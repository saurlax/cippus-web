<script setup lang="ts">
import MarkdownArticle from "~/components/MarkdownArticle.vue";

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
const uploadingImages = ref(0);
const editorRef = ref<{ textareaRef?: HTMLTextAreaElement } | null>(null);
let uploadSequence = 0;
let activeSave: Promise<boolean> | null = null;
const pendingImageUploads = new Set<Promise<void>>();

const dirty = computed(
  () => content.value.trim() !== savedContent.value.trim(),
);

function getErrorMessage(error: any) {
  return error?.data?.message || error?.message || "请稍后重试";
}

function formatSavedAt(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "";
  }

  return date.toLocaleString("zh-CN", { hour12: false });
}

async function saveOnce(silent: boolean): Promise<boolean> {
  saving.value = true;
  const submittedContent = content.value;
  try {
    const saved = await $fetch<QaDocument>("/api/admin/qa", {
      method: "PUT",
      body: { content: submittedContent },
    });

    if (content.value === submittedContent) {
      content.value = saved.content;
    }
    savedContent.value = saved.content;
    updatedAt.value = saved.updatedAt;
    return true;
  } catch (error: any) {
    toast.add({
      title: silent ? "自动保存失败，已取消离开" : "保存失败",
      description: getErrorMessage(error),
      color: "error",
    });
    return false;
  } finally {
    saving.value = false;
    activeSave = null;
  }
}

async function persistQa(
  silent = false,
): Promise<"saved" | "unchanged" | "failed"> {
  while (pendingImageUploads.size > 0) {
    await Promise.allSettled([...pendingImageUploads]);
  }

  let didSave = false;
  while (dirty.value) {
    if (activeSave) {
      const ok = await activeSave;
      if (!ok) {
        return "failed";
      }
      didSave = true;
      continue;
    }

    activeSave = saveOnce(silent);
    const ok = await activeSave;
    if (!ok) {
      return "failed";
    }
    didSave = true;
  }

  return didSave ? "saved" : "unchanged";
}

async function saveQa() {
  if (saving.value || uploadingImages.value > 0) {
    return;
  }

  const result = await persistQa();
  if (result === "saved") {
    toast.add({ title: "Q&A 已保存", color: "success" });
  }
}

async function restoreEditorSelection(start: number, end: number) {
  await nextTick();
  const textarea = editorRef.value?.textareaRef;
  if (!textarea) {
    return;
  }

  textarea.focus();
  textarea.setSelectionRange(start, end);
}

function replaceImageMarker(marker: string, replacement: string) {
  const markerIndex = content.value.indexOf(marker);
  if (markerIndex < 0) {
    return;
  }

  const textarea = editorRef.value?.textareaRef;
  const selectionStart = textarea?.selectionStart;
  const selectionEnd = textarea?.selectionEnd;
  const wasFocused = textarea && document.activeElement === textarea;

  content.value =
    content.value.slice(0, markerIndex) +
    replacement +
    content.value.slice(markerIndex + marker.length);

  if (wasFocused && selectionStart !== undefined && selectionEnd !== undefined) {
    const delta = replacement.length - marker.length;
    const nextStart =
      selectionStart > markerIndex
        ? Math.max(markerIndex, selectionStart + delta)
        : selectionStart;
    const nextEnd =
      selectionEnd > markerIndex
        ? Math.max(markerIndex, selectionEnd + delta)
        : selectionEnd;
    void restoreEditorSelection(nextStart, nextEnd);
  }
}

async function uploadPastedImage(file: File, marker: string) {
  try {
    const formData = new FormData();
    formData.append("file", file);
    const uploaded = await $fetch<{ url: string }>("/api/admin/qa/images", {
      method: "POST",
      body: formData,
    });

    replaceImageMarker(marker, `![图片](${uploaded.url})`);
  } catch (error: any) {
    replaceImageMarker(marker, "");
    toast.add({
      title: "图片上传失败",
      description: getErrorMessage(error),
      color: "error",
    });
  } finally {
    uploadingImages.value = Math.max(0, uploadingImages.value - 1);
  }
}

function handleEditorPaste(event: ClipboardEvent) {
  const clipboard = event.clipboardData;
  if (!clipboard) {
    return;
  }

  let files: File[] = [];

  for (const item of Array.from(clipboard.items)) {
    if (item.kind !== "file" || !item.type.startsWith("image/")) {
      continue;
    }

    const file = item.getAsFile();
    if (file) {
      files.push(file);
    }
  }

  if (!files.length) {
    files = Array.from(clipboard.files).filter((file) =>
      file.type.startsWith("image/"),
    );
  }

  if (!files.length) {
    return;
  }

  event.preventDefault();

  const textarea = event.target as HTMLTextAreaElement | null;
  if (!textarea) {
    return;
  }

  const selectionStart = textarea.selectionStart ?? content.value.length;
  const selectionEnd = textarea.selectionEnd ?? selectionStart;
  const uploads = files.map((file) => ({
    file,
    marker: `<!--qa-image-upload-${Date.now().toString(36)}-${++uploadSequence}-->`,
  }));
  const insertion = uploads.map((upload) => upload.marker).join("");

  content.value =
    content.value.slice(0, selectionStart) +
    insertion +
    content.value.slice(selectionEnd);
  uploadingImages.value += uploads.length;
  void restoreEditorSelection(
    selectionStart + insertion.length,
    selectionStart + insertion.length,
  );

  for (const upload of uploads) {
    const task = uploadPastedImage(upload.file, upload.marker);
    pendingImageUploads.add(task);
    void task.finally(() => pendingImageUploads.delete(task));
  }
}

onBeforeRouteLeave(async () => {
  const result = await persistQa(true);
  if (result === "failed") {
    return false;
  }
  if (result === "saved") {
    toast.add({ title: "已自动保存 Q&A", color: "success" });
  }
  return true;
});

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
            :disabled="!dirty || saving || uploadingImages > 0"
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
          description="使用 ## 作为主要标题、### 作为子标题，前端会自动生成目录索引；支持列表、表格、引用、链接和代码块。在编辑区直接粘贴图片，会自动上传并插入到光标所在位置。"
        />

        <div class="grid gap-4 xl:grid-cols-2">
          <section class="flex min-w-0 flex-col gap-2">
            <div class="flex items-center justify-between gap-3">
              <h3 class="text-sm font-medium text-highlighted">
                Markdown 内容
              </h3>
              <span
                v-if="uploadingImages > 0"
                class="inline-flex items-center gap-1.5 text-xs text-primary"
              >
                <UIcon
                  name="i-lucide-loader-circle"
                  class="size-3.5 animate-spin"
                />
                正在上传 {{ uploadingImages }} 张图片…
              </span>
              <span v-else class="text-xs text-muted">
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
              ref="editorRef"
              v-model="content"
              :rows="24"
              class="w-full font-mono text-sm leading-6"
              placeholder="## 标题\n\n在这里编写 Q&A 内容……"
              aria-label="Q&A Markdown 内容"
              @paste="handleEditorPaste"
            />
          </section>

          <section class="flex min-w-0 flex-col gap-2">
            <h3 class="text-sm font-medium text-highlighted">实时预览</h3>
            <div
              class="max-h-[calc(100vh-17rem)] min-h-72 overflow-y-auto pr-1"
            >
              <MarkdownArticle :content="content" :show-toc="false">
                <template #empty>
                  <div
                    class="flex min-h-72 items-center justify-center rounded-2xl border border-dashed border-default bg-elevated/20 px-6 text-sm text-muted"
                  >
                    在左侧输入 Markdown 后，这里会实时显示预览
                  </div>
                </template>
              </MarkdownArticle>
            </div>
          </section>
        </div>
      </div>
    </template>
  </UDashboardPanel>
</template>
