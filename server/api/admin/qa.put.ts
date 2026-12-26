export default defineEventHandler(async (event) => {
  const body = qaContentUpdateSchema.parse(await readBody(event));
  const saved = await saveQaContent(body.content);

  if (!saved) {
    throw createError({ statusCode: 500, statusMessage: "Q&A 保存失败" });
  }

  return saved;
});
