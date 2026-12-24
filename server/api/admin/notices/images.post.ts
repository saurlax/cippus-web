import { storeMarkdownImage } from "~~/server/utils/markdown-images";

export default defineEventHandler(async (event) => {
  const form = await readFormData(event);
  const file = form.get("file");

  if (!(file instanceof File)) {
    throw createError({ statusCode: 400, message: "请选择要上传的图片" });
  }

  return await storeMarkdownImage(file, "notices");
});
