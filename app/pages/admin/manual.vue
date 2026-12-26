<script setup lang="ts">
import MarkdownArticle from "~/components/MarkdownArticle.vue";

type AdminManualDocument = {
  content: string;
  updatedAt: string | null;
};

const toast = useToast();
const { data: manual } = await useFetch<AdminManualDocument>(
  "/api/admin/manual",
  { default: () => ({ content: "", updatedAt: null }) },
);

const editing = ref(false);
const content = ref(manual.value?.content || "");
const savedContent = ref(manual.value?.content || "");
const updatedAt = ref<string | null>(manual.value?.updatedAt || null);
const saving = ref(false);
const uploadingImages = ref(0);
const editorRef = ref<{ textareaRef?: HTMLTextAreaElement } | null>(null);
let uploadSequence = 0;
let activeSave: Promise<boolean> | null = null;
let autoSaveTimer: ReturnType<typeof setTimeout> | undefined;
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

function startEditing() {
  content.value = savedContent.value;
  editing.value = true;
  void nextTick(() => editorRef.value?.textareaRef?.focus());
}

function cancelEditing() {
  if (saving.value || uploadingImages.value > 0) {
    return;
  }

  content.value = savedContent.value;
  editing.value = false;
}

async function saveOnce(
  silent: boolean,
  failureTitle?: string,
): Promise<boolean> {
  saving.value = true;
  const submittedContent = content.value;

  try {
    const saved = await $fetch<AdminManualDocument>("/api/admin/manual", {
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
      title:
        failureTitle || (silent ? "自动保存失败，已取消离开" : "保存失败"),
      description: getErrorMessage(error),
      color: "error",
    });
    return false;
  } finally {
    saving.value = false;
    activeSave = null;
  }
}

async function persistManual(
  silent = false,
  failureTitle?: string,
): Promise<"saved" | "unchanged" | "failed"> {
  while (pendingImageUploads.size > 0) {
    await Promise.allSettled([...pendingImageUploads]);
  }

  if (!dirty.value) {
    return "unchanged";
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

    activeSave = saveOnce(silent, failureTitle);
    const ok = await activeSave;
    if (!ok) {
      return "failed";
    }
    didSave = true;
  }

  return didSave ? "saved" : "unchanged";
}

async function saveManual() {
  if (saving.value || uploadingImages.value > 0) {
    return;
  }

  if (autoSaveTimer) {
    clearTimeout(autoSaveTimer);
    autoSaveTimer = undefined;
  }

  const result = await persistManual();
  if (result === "failed") {
    return;
  }

  editing.value = false;
  if (result === "saved") {
    toast.add({
      title: "管理员使用手册已保存",
      color: "success",
      icon: "i-lucide-check",
    });
  }
}

function scheduleAutoSave() {
  if (autoSaveTimer) {
    clearTimeout(autoSaveTimer);
    autoSaveTimer = undefined;
  }

  if (!editing.value || !dirty.value) {
    return;
  }

  autoSaveTimer = setTimeout(() => {
    autoSaveTimer = undefined;
    if (
      !editing.value ||
      !dirty.value ||
      saving.value ||
      uploadingImages.value > 0 ||
      pendingImageUploads.size > 0
    ) {
      return;
    }

    void persistManual(true, "自动保存失败");
  }, 1200);
}

watch([content, editing], () => {
  scheduleAutoSave();
});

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
    const uploaded = await $fetch<{ url: string }>(
      "/api/admin/manual/images",
      {
        method: "POST",
        body: formData,
      },
    );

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
    marker: `<!--manual-image-upload-${Date.now().toString(36)}-${++uploadSequence}-->`,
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
  if (autoSaveTimer) {
    clearTimeout(autoSaveTimer);
    autoSaveTimer = undefined;
  }

  const result = await persistManual(true);
  if (result === "failed") {
    return false;
  }
  if (result === "saved") {
    toast.add({ title: "管理员使用手册已自动保存", color: "success" });
  }
  return true;
});

function saveManualOnPageHide() {
  if (autoSaveTimer) {
    clearTimeout(autoSaveTimer);
    autoSaveTimer = undefined;
  }

  if (
    !editing.value ||
    !dirty.value ||
    saving.value ||
    uploadingImages.value > 0 ||
    pendingImageUploads.size > 0
  ) {
    return;
  }

  try {
    sessionStorage.setItem("admin-manual-pending-pagehide-save", "1");
  } catch {
    // 禁用会话存储时仍可用 keepalive 请求保存。
  }
  void fetch("/api/admin/manual", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ content: content.value }),
    credentials: "same-origin",
    keepalive: true,
  }).catch(() => {});
}

function handleBeforeUnload(event: BeforeUnloadEvent) {
  if (!dirty.value && pendingImageUploads.size === 0) {
    return;
  }

  event.preventDefault();
  event.returnValue = "";
}

async function refreshPageHideSavedContent() {
  if (
    sessionStorage.getItem("admin-manual-pending-pagehide-save") !== "1"
  ) {
    return;
  }

  try {
    const latest = await $fetch<AdminManualDocument>("/api/admin/manual");
    if (!editing.value) {
      content.value = latest.content || "";
      savedContent.value = latest.content || "";
      updatedAt.value = latest.updatedAt || null;
    }
  } catch {
    // 保留标记，下次进入手册页时再尝试同步刷新后的内容。
  } finally {
    sessionStorage.removeItem("admin-manual-pending-pagehide-save");
  }
}

onMounted(() => {
  window.addEventListener("beforeunload", handleBeforeUnload);
  window.addEventListener("pagehide", saveManualOnPageHide);
  window.setTimeout(() => {
    void refreshPageHideSavedContent();
  }, 600);
});

onBeforeUnmount(() => {
  if (autoSaveTimer) {
    clearTimeout(autoSaveTimer);
  }
  window.removeEventListener("beforeunload", handleBeforeUnload);
  window.removeEventListener("pagehide", saveManualOnPageHide);
});
</script>

<template>
  <UDashboardPanel>
    <template #header>
      <UDashboardNavbar title="管理员使用手册">
        <template #right>
          <template v-if="editing">
            <UButton
              color="neutral"
              variant="ghost"
              label="取消"
              :disabled="saving || uploadingImages > 0"
              @click="cancelEditing"
            />
            <UButton
              icon="i-lucide-save"
              label="保存"
              :loading="saving"
              :disabled="uploadingImages > 0"
              @click="saveManual"
            />
          </template>
          <UButton
            v-else
            icon="i-lucide-pencil"
            label="编辑"
            @click="startEditing"
          />
        </template>
      </UDashboardNavbar>
    </template>

    <template #body>
      <div v-if="editing" class="space-y-4">
        <UAlert
          color="info"
          variant="subtle"
          icon="i-lucide-lightbulb"
          title="Markdown 编写提示"
          description="支持标题、列表、表格、引用、链接和代码块；保存后会以排版后的 Markdown 阅读视图显示。编辑区可直接粘贴图片，会自动上传并插入到光标所在位置；离开页面或刷新时会自动保存。"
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
              placeholder="## 管理员使用手册\n\n在这里编写管理员使用手册……"
              aria-label="管理员使用手册 Markdown 内容"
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

      <div v-else class="space-y-4">
        <p v-if="updatedAt" class="text-xs text-muted">
          上次更新：{{ formatSavedAt(updatedAt) }}
        </p>
        <MarkdownArticle :content="savedContent" toc-label="手册目录">
          <template #empty>
            <div class="rounded-2xl border border-default bg-default p-8 sm:p-10">
              <UEmpty
                icon="i-lucide-book-open-text"
                title="暂无管理员使用手册"
                description="点击右上角「编辑」开始编写。"
              />
            </div>
          </template>
        </MarkdownArticle>
      </div>
    </template>
  </UDashboardPanel>
</template>
