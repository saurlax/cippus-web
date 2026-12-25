import { eq } from "drizzle-orm";
import { db, schema } from "@nuxthub/db";
import { z } from "zod";

const passwordSchema = z.object({
  newPassword: z.string().trim().min(1).max(128),
});

export default defineEventHandler(async (event) => {
  const { user: sessionUser } = await requireUserSession(event);
  const body = passwordSchema.parse(await readBody(event));

  const [updated] = await db
    .update(schema.users)
    .set({ password: await hashPassword(body.newPassword) })
    .where(eq(schema.users.id, sessionUser.id))
    .returning({ id: schema.users.id });

  if (!updated) {
    throw createError({ statusCode: 404, statusMessage: "用户不存在" });
  }

  return { success: true };
});
