import { findUnregisteredMembers } from "~~/server/utils/achievement-members";

export default defineEventHandler(async (event) => {
  await requireUserSession(event);
  const username = getQuery(event).username;
  if (typeof username !== "string" || !username.trim()) {
    throw createError({ statusCode: 400, statusMessage: "请输入成员学号" });
  }

  const missing = await findUnregisteredMembers([username]);
  return { exists: missing.length === 0 };
});
