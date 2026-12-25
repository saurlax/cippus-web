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
      eq(schema.userNotifications.resourceType, "innovation"),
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
  const displayIds = (user.displayAchievements?.innovation || []).filter(Number.isInteger);

  if (!canViewAll && !displayIds.length) {
    return [];
  }

  const innovations = await db.query.innovations.findMany({
    where: canViewAll
      ? sql`"innovations"."members" @> ARRAY[${username}]::text[]`
      : and(
          sql`"innovations"."members" @> ARRAY[${username}]::text[]`,
          eq(schema.innovations.status, "approved"),
          inArray(schema.innovations.id, displayIds),
        ),
    orderBy: schema.innovations.updatedAt,
  });

  if (isOwner) {
    return await attachReviewNotifications(user.id, innovations);
  }

  return session.user?.admin
    ? innovations
    : innovations.map(toPublicAchievementSummary);
});
