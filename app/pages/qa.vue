<script setup lang="ts">
import MarkdownArticle from "~/components/MarkdownArticle.vue";

type QaDocument = {
  content: string;
  updatedAt: string | null;
};

const { data: qa } = await useFetch<QaDocument>("/api/qa", {
  default: () => ({ content: "", updatedAt: null }),
});

const updatedAt = computed(() =>
  qa.value?.content.trim() ? qa.value.updatedAt : null,
);

function formatUpdatedAt(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "";
  }

  return new Intl.DateTimeFormat("zh-CN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

useHead({ title: "Q&A" });
</script>

<template>
  <UContainer class="pb-20 sm:pb-28">
    <div class="mx-auto max-w-7xl">
      <UPageHeader
        title="Q&A"
        description="科创积分申报常见问题与解答"
      >
        <template v-if="updatedAt" #links>
          <span class="inline-flex items-center gap-1.5 text-sm text-muted">
            <UIcon name="i-lucide-clock-3" class="size-4" />
            最近更新 {{ formatUpdatedAt(updatedAt) }}
          </span>
        </template>
      </UPageHeader>

      <div class="mt-8">
        <MarkdownArticle :content="qa?.content || ''">
          <template #empty>
            <div
              class="rounded-2xl border border-dashed border-default bg-elevated/20 px-6 py-16"
            >
              <UEmpty
                variant="naked"
                icon="i-lucide-book-open-text"
                title="Q&A 内容正在整理中"
                description="暂时还没有问答内容，请稍后再来看看。"
              />
            </div>
          </template>
        </MarkdownArticle>
      </div>
    </div>
  </UContainer>
</template>
