<script setup lang="ts">
import { markdownToPlainText } from "~/utils/markdown-text";
import IndexEntryList from "~/components/IndexEntryList.vue";

const { data: notices } = await useFetch("/api/notices");

const entries = computed(() =>
  (notices.value || []).map((notice: any) => {
    const text = markdownToPlainText(notice.content);
    return {
      id: notice.id,
      title: notice.title,
      description: text.length > 100 ? `${text.slice(0, 100)}...` : text,
      date: notice.createdAt,
      to: `/notices/${notice.id}`,
    };
  }),
);
</script>

<template>
  <UContainer>
    <UPageHeader title="公告列表" />
    <UPageBody>
      <IndexEntryList :items="entries" empty-title="暂无公告" />
    </UPageBody>
  </UContainer>
</template>
