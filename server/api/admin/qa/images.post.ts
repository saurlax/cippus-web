import { randomUUID } from "node:crypto";
import { blob, ensureBlob } from "hub:blob";

const MAX_IMAGE_SIZE = 8 * 1024 * 1024;
const IMAGE_TYPES: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif",
};

function hasImageSignature(bytes: Uint8Array, type: string) {
  if (type === "image/png") {
    return [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every(
      (value, index) => bytes[index] === value,
    );
  }

  if (type === "image/jpeg" || type === "image/jpg") {
    return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  }

  if (type === "image/webp") {
    return (
      String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" &&
      String.fromCharCode(...bytes.slice(8, 12)) === "WEBP"
    );
  }

  if (type === "image/gif") {
    const signature = String.fromCharCode(...bytes.slice(0, 6));
    return signature === "GIF87a" || signature === "GIF89a";
  }

  return false;
}

export default defineEventHandler(async (event) => {
  const form = await readFormData(event);
  const file = form.get("file");

  if (!(file instanceof File)) {
    throw createError({ statusCode: 400, message: "请选择要上传的图片" });
  }

  const extension = IMAGE_TYPES[file.type];
  if (!extension) {
    throw createError({
      statusCode: 400,
      message: "仅支持 PNG、JPG、WebP 或 GIF 图片",
    });
  }

  if (file.size <= 0 || file.size > MAX_IMAGE_SIZE) {
    throw createError({ statusCode: 400, message: "图片大小不能超过 8MB" });
  }

  ensureBlob(file, {
    maxSize: "8MB",
    types: ["image"],
  });

  const header = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  if (!hasImageSignature(header, file.type)) {
    throw createError({ statusCode: 400, message: "图片文件格式无效" });
  }

  const filename = `${Date.now()}-${randomUUID().slice(0, 8)}.${extension}`;
  const pathname = `qa/${new Date().getFullYear()}/${filename}`;
  const uploaded = await blob.put(pathname, file);

  return {
    pathname: uploaded.pathname,
    url: `/images/${uploaded.pathname}`,
    size: uploaded.size,
  };
});
