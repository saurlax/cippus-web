import { eq } from "drizzle-orm";
import { db, schema } from "@nuxthub/db";
import { z } from "zod";

export const qaContentUpdateSchema = z.object({
  content: z.string().trim().max(100_000),
});

export async function getQaContent() {
  const qa = await db.query.qaContents.findFirst({
    columns: { content: true, updatedAt: true },
  });

  return qa ?? { content: "", updatedAt: null };
}

export async function saveQaContent(content: string) {
  if (!content) {
    await db.delete(schema.qaContents).where(eq(schema.qaContents.id, 1));
    return { content: "", updatedAt: null };
  }

  const [saved] = await db
    .insert(schema.qaContents)
    .values({ id: 1, content })
    .onConflictDoUpdate({
      target: schema.qaContents.id,
      set: { content, updatedAt: new Date() },
    })
    .returning({
      content: schema.qaContents.content,
      updatedAt: schema.qaContents.updatedAt,
    });

  return saved;
}
