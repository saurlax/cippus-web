import { eq } from "drizzle-orm";
import { db, schema } from "@nuxthub/db";
import { z } from "zod";
import { assertRegisteredMembers } from "~~/server/utils/achievement-members";
import { removeAchievementFromApplications } from "~~/server/utils/application-scoring";
import { createAchievementReviewNotification } from "~~/server/utils/notifications";

const updateSchema = z.object({
  name: z.string().trim().min(1).optional(),
  type: z.enum(patentTypeValues).optional(),
  status: z.enum(reviewStatusValues).optional(),
  date: z.coerce.date().optional(),
  members: z.array(z.string().trim().min(1)).optional(),
  evidences: z.array(z.string().min(1)).optional(),
  reviewReason: z.string().trim().optional(),
});

export default defineEventHandler(async (event) => {
  const id = Number(getRouterParam(event, "id"));
  const body = updateSchema.parse(await readBody(event));
  if (body.members) {
    await assertRegisteredMembers(body.members);
  }
  const current = await db.query.patents.findFirst({
    where: eq(schema.patents.id, id),
    with: {
      user: {
        columns: {
          id: true,
          username: true,
        },
      },
    },
  });

  if (!current) {
    throw createError({ statusCode: 404, statusMessage: "专利记录不存在" });
  }

  if (body.status === "rejected" && !body.reviewReason) {
    throw createError({ statusCode: 400, statusMessage: "拒绝审核时必须填写理由" });
  }

  const { reviewReason, ...updateBody } = body;

  const [updated] = await db
    .update(schema.patents)
    .set(updateBody)
    .where(eq(schema.patents.id, id))
    .returning();

  if (!updated) {
    throw createError({ statusCode: 404, statusMessage: "专利记录不存在" });
  }

  // 申报只接受已通过成果；从已通过退回任何其他状态时都要同步撤回申报条目。
  if (current.status === "approved" && body.status && body.status !== "approved") {
    await removeAchievementFromApplications("patent", id);
  }

  if (
    body.status &&
    body.status !== current.status &&
    (body.status === "approved" || body.status === "rejected")
  ) {
    await createAchievementReviewNotification({
      userId: current.user.id,
      resourceType: "patent",
      resourceId: current.id,
      recordTypeLabel: "专利",
      recordName: updated.name,
      status: body.status,
      reason: reviewReason,
    });
  }

  return updated;
});
