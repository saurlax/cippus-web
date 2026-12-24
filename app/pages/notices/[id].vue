<script setup lang="ts">
import MarkdownArticle from "~/components/MarkdownArticle.vue";

const route = useRoute();
const { data: notice } = await useFetch(`/api/notices/${route.params.id}`);
if (!notice.value) {
  throw createError({ statusCode: 404 });
}

const links = [
  {
    label: "返回列表",
    icon: "i-heroicons-arrow-left",
    to: "/notices",
  },
];
</script>

<template>
  <UContainer v-if="notice">
    <UPageHeader headline="公告" :title="notice.title" :links="links" />

    <UPage>
      <UPageBody>
        <MarkdownArticle :content="notice.content" :show-toc="false" />
      </UPageBody>
    </UPage>
  </UContainer>
</template>
