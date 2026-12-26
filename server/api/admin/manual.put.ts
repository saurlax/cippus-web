export default defineEventHandler(async (event) => {
  const body = adminManualUpdateSchema.parse(await readBody(event));
  const saved = await saveAdminManual(body.content);

  if (!saved) {
    throw createError({ statusCode: 500, statusMessage: "管理员使用手册保存失败" });
  }

  return saved;
});
