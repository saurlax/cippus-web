<script setup lang="ts">
type NoticeDocument = {
  id: number;
  title: string;
  category: string | null;
  content: string;
  createdAt: string;
  updatedAt: string;
};

const route = useRoute();
const id = Number(route.params.id);
if (!Number.isInteger(id) || id <= 0) {
  throw createError({ statusCode: 404, statusMessage: "公告不存在" });
}

const { data: notice, error } = await useFetch<NoticeDocument>(
  `/api/admin/notices/${id}`,
);
if (error.value || !notice.value) {
  throw createError({ statusCode: 404, statusMessage: "公告不存在" });
}

useHead({ title: `编辑公告 - ${notice.value.title}` });
</script>

<template>
  <AdminNoticeEditor v-if="notice" :initial-notice="notice" />
</template>
