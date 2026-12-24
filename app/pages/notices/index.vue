<script setup lang="ts">
import { markdownToPlainText } from "~/utils/markdown-text";

const { data: notices } = await useFetch("/api/notices");

// 描述固定行数截断，避免长内容把卡片撑高；text-wrap 用于消除与 line-clamp 省略号的冲突
const descriptionClamp = "line-clamp-5 text-wrap";

const posts = computed(() => {
  return notices.value?.map((notice: any) => {
    const text = markdownToPlainText(notice.content);
    return {
      title: notice.title,
      description: text.length > 100 ? `${text.slice(0, 100)}...` : text,
      date: notice.createdAt,
      to: `/notices/${notice.id}`,
      ui: { description: descriptionClamp },
    };
  });
});
</script>

<template>
  <UContainer>
    <UPageHeader title="公告列表" />
    <UPageBody>
      <UBlogPosts v-spotlight :posts />
    </UPageBody>
  </UContainer>
</template>
