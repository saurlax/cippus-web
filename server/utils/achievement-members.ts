import { inArray } from "drizzle-orm";
import { db, schema } from "@nuxthub/db";

export async function findUnregisteredMembers(members: string[]) {
  const usernames = Array.from(
    new Set(members.map((member) => member.trim()).filter(Boolean)),
  );
  if (!usernames.length) {
    return [];
  }

  const existing = await db.query.users.findMany({
    where: inArray(schema.users.username, usernames),
    columns: { username: true },
  });
  const existingNames = new Set(existing.map((user) => user.username));

  return usernames.filter((username) => !existingNames.has(username));
}

export async function assertRegisteredMembers(members: string[]) {
  const missing = await findUnregisteredMembers(members);
  if (missing.length) {
    throw createError({
      statusCode: 400,
      statusMessage: "不能添加尚未注册的成员",
    });
  }
}
