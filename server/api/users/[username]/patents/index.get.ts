import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { db, schema } from "@nuxthub/db";
import { toPublicAchievementSummary } from "~~/server/utils/public-achievements";

async function attachReviewNotifications(userId: number, records: any[]) {
  const ids = records.map((item) => item.id);
  if (!ids.length) {
    return records;
  }

  const notifications = await db.query.userNotifications.findMany({
    where: and(
      eq(schema.userNotifications.userId, userId),
      eq(schema.userNotifications.resourceType, "patent"),
      eq(schema.userNotifications.category, "review"),
      inArray(schema.userNotifications.resourceId, ids),
    ),
    orderBy: desc(schema.userNotifications.createdAt),
  });
  const notificationsByResource = Map.groupBy(
    notifications,
    (item) => item.resourceId,
  );

  return records.map((item) => ({
    ...item,
    reviewNotifications: notificationsByResource.get(item.id) || [],
  }));
}

export default defineEventHandler(async (event) => {
  const username = getRouterParam(event, "username")!;
  const session = await getUserSession(event);
  const user = await db.query.users.findFirst({
    where: eq(schema.users.username, username),
    columns: { id: true, username: true, displayAchievements: true },
  });

  if (!user) {
    throw createError({ statusCode: 404, statusMessage: "User not found" });
  }

  const isOwner = session.user?.username === username;
  const canViewAll = isOwner || !!session.user?.admin;
  const displayIds = (user.displayAchievements?.patent || []).filter(Number.isInteger);

  if (!canViewAll && !displayIds.length) {
    return [];
  }

  const patents = await db.query.patents.findMany({
    where: canViewAll
      ? sql`"patents"."members" @> ARRAY[${username}]::text[]`
      : and(
          sql`"patents"."members" @> ARRAY[${username}]::text[]`,
          eq(schema.patents.status, "approved"),
          inArray(schema.patents.id, displayIds),
        ),
    orderBy: schema.patents.updatedAt,
  });

  if (isOwner) {
    return await attachReviewNotifications(user.id, patents);
  }

  return session.user?.admin ? patents : patents.map(toPublicAchievementSummary);
});
