import { and, eq } from "drizzle-orm";
import { db, schema } from "@nuxthub/db";
import { z } from "zod";
import { assertRegisteredMembers } from "~~/server/utils/achievement-members";

const updateSchema = z.object({
  contestId: z.coerce.number().int().positive().optional(),
  level: z.enum(awardLevelValues).optional(),
  type: z.enum(awardTypeValues).optional(),
  date: z.coerce.date().optional(),
  certificateDate: z.coerce.date().nullable().optional(),
  members: z.array(z.string().trim().min(1)).optional(),
  evidences: z.array(z.string().min(1)).optional(),
  status: z.enum(["draft", "pending"]).optional(),
});

function normalizeMembers(members: string[] | undefined) {
  return Array.from(
    new Set((members || []).map((item) => item.trim()).filter((item) => item.length > 0)),
  );
}

export default defineEventHandler(async (event) => {
  const username = getRouterParam(event, "username")!;
  const id = Number(getRouterParam(event, "id"));
  const session = await requireUserSession(event);
  if (session.user?.username !== username)
    throw createError({ statusCode: 403 });

  const user = await db.query.users.findFirst({
    where: eq(schema.users.username, username),
    columns: { id: true },
  });
  const body = updateSchema.parse(await readBody(event));
  if (body.members) {
    await assertRegisteredMembers(body.members);
  }
  const current = await db.query.awards.findFirst({
    where: and(eq(schema.awards.id, id), eq(schema.awards.userId, user!.id)),
  });

  if (!current) {
    throw createError({ statusCode: 404, statusMessage: "奖项记录不存在" });
  }

  if (current.status === "pending") {
    if (body.status !== "draft" || Object.keys(body).length !== 1) {
      throw createError({ statusCode: 400, statusMessage: "审核中的成就只能回退为草稿" });
    }
    const [updated] = await db
      .update(schema.awards)
      .set({ status: "draft" })
      .where(and(eq(schema.awards.id, id), eq(schema.awards.userId, user!.id)))
      .returning();
    return updated;
  }

  if (current.status !== "draft") {
    throw createError({ statusCode: 400, statusMessage: "已审核或已拒绝的成就不能修改" });
  }

  const updateBody = {
    ...body,
    ...(body.members ? { members: normalizeMembers(body.members) } : {}),
  };
  const [updated] = await db
    .update(schema.awards)
    .set(updateBody)
    .where(and(eq(schema.awards.id, id), eq(schema.awards.userId, user!.id)))
    .returning();
  return updated;
});
