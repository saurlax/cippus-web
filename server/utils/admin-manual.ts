import { eq } from "drizzle-orm";
import { db, schema } from "@nuxthub/db";
import { z } from "zod";

export const adminManualUpdateSchema = z.object({
  content: z.string().trim().max(100_000),
});

export async function getAdminManual() {
  const manual = await db.query.adminManual.findFirst({
    columns: { content: true, updatedAt: true },
  });

  return manual ?? { content: "", updatedAt: null };
}

export async function saveAdminManual(content: string) {
  if (!content) {
    await db.delete(schema.adminManual).where(eq(schema.adminManual.id, 1));
    return { content: "", updatedAt: null };
  }

  const [saved] = await db
    .insert(schema.adminManual)
    .values({ id: 1, content })
    .onConflictDoUpdate({
      target: schema.adminManual.id,
      set: { content, updatedAt: new Date() },
    })
    .returning({
      content: schema.adminManual.content,
      updatedAt: schema.adminManual.updatedAt,
    });

  return saved;
}
