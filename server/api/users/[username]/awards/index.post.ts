import { eq } from "drizzle-orm";
import { db, schema } from "@nuxthub/db";
import { z } from "zod";
import { assertRegisteredMembers } from "~~/server/utils/achievement-members";

const createSchema = z.object({
  contestId: z.coerce.number().int().positive(),
  level: z.enum(awardLevelValues),
  type: z.enum(awardTypeValues),
  date: z.coerce.date(),
  certificateDate: z.coerce.date().nullable().optional(),
  members: z.array(z.string().trim().min(1)).optional(),
  evidences: z.array(z.string().min(1)).optional(),
  status: z.enum(["draft", "pending"]).optional(),
});

function normalizeMembers(members: string[] | undefined, fallbackUsername: string) {
  const next = Array.from(
    new Set((members || []).map((item) => item.trim()).filter((item) => item.length > 0)),
  );
  return next.length ? next : [fallbackUsername];
}

export default defineEventHandler(async (event) => {
  const username = getRouterParam(event, "username")!;
  const session = await requireUserSession(event);
  if (session.user?.username !== username)
    throw createError({ statusCode: 403 });

  const user = await db.query.users.findFirst({
    where: eq(schema.users.username, username),
    columns: { id: true },
  });
  const body = createSchema.parse(await readBody(event));
  const members = normalizeMembers(body.members, username);
  await assertRegisteredMembers(members);
  const [award] = await db
    .insert(schema.awards)
    .values([
      {
        userId: user!.id,
        ...body,
        members,
        evidences: body.evidences || [],
        status: body.status || "draft",
      },
    ])
    .returning();
  return award;
});
