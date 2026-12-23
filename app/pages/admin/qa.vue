<script setup lang="ts">
type QaDocument = {
  content: string;
  updatedAt: string | null;
};

const toast = useToast();

const { data: qa } = await useFetch<QaDocument>("/api/admin/qa", {
  default: () => ({ content: "", updatedAt: null }),
});

const content = ref(qa.value?.content || "");
const savedContent = ref(qa.value?.content || "");
const updatedAt = ref<string | null>(qa.value?.updatedAt || null);
const saving = ref(false);

const dirty = computed(
  () => content.value.trim() !== savedContent.value.trim(),
);

function formatSavedAt(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "";
  }

  return date.toLocaleString("zh-CN", { hour12: false });
}

async function saveQa() {
  if (saving.value || !dirty.value) {
    return;
  }

  try {
    saving.value = true;
    const saved = await $fetch<QaDocument>("/api/admin/qa", {
      method: "PUT",
      body: { content: content.value },
    });

    content.value = saved.content;
    savedContent.value = saved.content;
    updatedAt.value = saved.updatedAt;
    toast.add({ title: "Q&A 已保存", color: "success" });
  } catch (error: any) {
    toast.add({
      title: "保存失败",
      description: error?.data?.message || error?.message || "请稍后重试",
      color: "error",
    });
  } finally {
    saving.value = false;
  }
}

function handleBeforeUnload(event: BeforeUnloadEvent) {
  if (!dirty.value) {
    return;
  }

  event.preventDefault();
  event.returnValue = "";
}

onMounted(() => {
  window.addEventListener("beforeunload", handleBeforeUnload);
});

onBeforeUnmount(() => {
  window.removeEventListener("beforeunload", handleBeforeUnload);
});
</script>

<template>
  <UDashboardPanel>
    <template #header>
      <UDashboardNavbar title="Q&A 管理">
        <template #right>
          <UButton
            to="/qa"
            target="_blank"
            icon="i-lucide-external-link"
            label="查看页面"
            color="neutral"
            variant="ghost"
          />
          <UButton
            icon="i-lucide-save"
            label="保存"
            :loading="saving"
            :disabled="!dirty || saving"
            @click="saveQa"
          />
        </template>
      </UDashboardNavbar>
    </template>

    <template #body>
      <div class="space-y-4">
        <UAlert
          color="info"
          variant="subtle"
          icon="i-lucide-lightbulb"
          title="Markdown 编写提示"
          description="使用 ## 作为主要标题、### 作为子标题，前端会自动生成目录索引；支持列表、表格、引用、链接和代码块。"
        />

        <div class="grid gap-4 xl:grid-cols-2">
          <section class="flex min-w-0 flex-col gap-2">
            <div class="flex items-center justify-between gap-3">
              <h3 class="text-sm font-medium text-highlighted">
                Markdown 内容
              </h3>
              <span class="text-xs text-muted">
                {{
                  dirty
                    ? "有未保存的修改"
                    : updatedAt
                      ? `上次保存：${formatSavedAt(updatedAt)}`
                      : "尚未保存"
                }}
              </span>
            </div>
            <UTextarea
              v-model="content"
              :rows="24"
              class="w-full font-mono text-sm leading-6"
              placeholder="## 标题\n\n在这里编写 Q&A 内容……"
              aria-label="Q&A Markdown 内容"
            />
          </section>

          <section class="flex min-w-0 flex-col gap-2">
            <h3 class="text-sm font-medium text-highlighted">实时预览</h3>
            <div
              class="max-h-[calc(100vh-17rem)] min-h-72 overflow-y-auto pr-1"
            >
              <QaMarkdown :content="content" :show-toc="false">
                <template #empty>
                  <div
                    class="flex min-h-72 items-center justify-center rounded-2xl border border-dashed border-default bg-elevated/20 px-6 text-sm text-muted"
                  >
                    在左侧输入 Markdown 后，这里会实时显示预览
                  </div>
                </template>
              </QaMarkdown>
            </div>
          </section>
        </div>
      </div>
    </template>
  </UDashboardPanel>
</template>
