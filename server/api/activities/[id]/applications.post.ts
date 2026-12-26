import { and, eq } from "drizzle-orm";
import { db, schema } from "@nuxthub/db";

export default defineEventHandler(async (event) => {
  const session = await requireUserSession(event);
  const activityId = Number(getRouterParam(event, "id"));

  if (!Number.isInteger(activityId) || activityId <= 0) {
    throw createError({ statusCode: 400, statusMessage: "活动 ID 非法" });
  }

  const activity = await db.query.activities.findFirst({
    where: eq(schema.activities.id, activityId),
    columns: { id: true, endDate: true },
  });

  if (!activity) {
    throw createError({ statusCode: 404, statusMessage: "活动不存在" });
  }

  if (activity.endDate < new Date()) {
    throw createError({ statusCode: 400, statusMessage: "申报已结束" });
  }

  const user = await db.query.users.findFirst({
    where: eq(schema.users.username, session.user.username),
    columns: { id: true },
  });

  if (!user) {
    throw createError({ statusCode: 404, statusMessage: "用户不存在" });
  }

  const existing = await db.query.applications.findFirst({
    where: and(
      eq(schema.applications.activityId, activityId),
      eq(schema.applications.userId, user.id),
    ),
    columns: { id: true },
  });

  if (existing) {
    throw createError({ statusCode: 409, statusMessage: "你已经创建过该活动申请" });
  }

  let application: typeof schema.applications.$inferSelect | undefined;
  try {
    [application] = await db
      .insert(schema.applications)
      .values({
        activityId,
        userId: user.id,
        status: "draft",
        totalScore: 0,
        effectiveTotalScore: 0,
      })
      .returning();
  } catch (error) {
    // 并发创建时由数据库唯一约束兜底；若已有记录则返回与普通重复创建一致的提示。
    const racedApplication = await db.query.applications.findFirst({
      where: and(
        eq(schema.applications.activityId, activityId),
        eq(schema.applications.userId, user.id),
      ),
      columns: { id: true },
    });
    if (racedApplication) {
      throw createError({
        statusCode: 409,
        statusMessage: "你已经创建过该活动申请",
      });
    }
    throw error;
  }

  if (!application) {
    throw createError({ statusCode: 500, statusMessage: "申请创建失败" });
  }

  return application;
});
