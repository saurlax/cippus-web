import { eq } from "drizzle-orm";
import { db, schema } from "@nuxthub/db";
import { removeUserAchievementsFromApplications } from "~~/server/utils/application-scoring";

export default defineEventHandler(async (event) => {
  const id = Number(getRouterParam(event, "id"));
  if (!Number.isInteger(id) || id <= 0) {
    throw createError({ statusCode: 400, statusMessage: "用户 ID 非法" });
  }

  const user = await db.query.users.findFirst({
    where: eq(schema.users.id, id),
    columns: {
      id: true,
      username: true,
      name: true,
      email: true,
      gender: true,
      college: true,
      admin: true,
    },
  });

  if (!user) {
    throw createError({ statusCode: 404, statusMessage: "User not found" });
  }

  await removeUserAchievementsFromApplications(user.id);

  await db.delete(schema.users).where(eq(schema.users.id, id));

  return user;
});
