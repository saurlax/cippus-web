<script setup lang="ts">
import MarkdownArticle from "~/components/MarkdownArticle.vue";

type NoticeDocument = {
  id: number;
  title: string;
  category: string | null;
  content: string;
  createdAt: string;
  updatedAt: string;
};

const props = defineProps<{
  initialNotice?: NoticeDocument | null;
}>();

const toast = useToast();
const noticeId = ref<number | null>(props.initialNotice?.id ?? null);
const title = ref(props.initialNotice?.title ?? "");
const category = ref(props.initialNotice?.category ?? "");
const content = ref(props.initialNotice?.content ?? "");
const savedTitle = ref(title.value);
const savedCategory = ref(category.value);
const savedContent = ref(content.value);
const updatedAt = ref<string | null>(props.initialNotice?.updatedAt ?? null);
const saving = ref(false);
const uploadingImages = ref(0);
const editorRef = ref<{ textareaRef?: HTMLTextAreaElement } | null>(null);
let uploadSequence = 0;
let activeSave: Promise<boolean> | null = null;
const pendingImageUploads = new Set<Promise<void>>();

const isNew = computed(() => noticeId.value === null);
const dirty = computed(
  () =>
    title.value.trim() !== savedTitle.value.trim() ||
    category.value.trim() !== savedCategory.value.trim() ||
    content.value.trim() !== savedContent.value.trim(),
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

function validateNotice() {
  if (!title.value.trim()) {
    return "请填写公告标题";
  }
  if (!content.value.trim()) {
    return "请填写公告内容";
  }
  return "";
}

async function saveOnce(silent: boolean): Promise<boolean> {
  saving.value = true;
  const submittedTitle = title.value.trim();
  const submittedCategory = category.value.trim() || null;
  const submittedContent = content.value;

  try {
    const saved =
      noticeId.value === null
        ? await $fetch<NoticeDocument>("/api/admin/notices", {
            method: "POST",
            body: {
              title: submittedTitle,
              category: submittedCategory,
              content: submittedContent,
            },
          })
        : await $fetch<NoticeDocument>(`/api/admin/notices/${noticeId.value}`, {
            method: "PUT",
            body: {
              title: submittedTitle,
              category: submittedCategory,
              content: submittedContent,
            },
          });

    noticeId.value = saved.id;
    if (title.value.trim() === submittedTitle) {
      title.value = saved.title;
    }
    if ((category.value.trim() || null) === submittedCategory) {
      category.value = saved.category ?? "";
    }
    if (content.value === submittedContent) {
      content.value = saved.content;
    }
    savedTitle.value = saved.title;
    savedCategory.value = saved.category ?? "";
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

async function persistNotice(
  silent = false,
): Promise<"saved" | "unchanged" | "failed"> {
  while (pendingImageUploads.size > 0) {
    await Promise.allSettled([...pendingImageUploads]);
  }

  if (!dirty.value) {
    return "unchanged";
  }

  const validationError = validateNotice();
  if (validationError) {
    toast.add({
      title: silent ? "自动保存失败，已取消离开" : "无法保存公告",
      description: validationError,
      color: "error",
    });
    return "failed";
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

async function saveNotice() {
  if (saving.value || uploadingImages.value > 0) {
    return;
  }

  const result = await persistNotice();
  if (result === "saved") {
    toast.add({ title: "公告已保存", color: "success" });
    await navigateTo("/admin/notices");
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
    const uploaded = await $fetch<{ url: string }>(
      "/api/admin/notices/images",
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
    marker: `<!--notice-image-upload-${Date.now().toString(36)}-${++uploadSequence}-->`,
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
  const result = await persistNotice(true);
  if (result === "failed") {
    return false;
  }
  if (result === "saved") {
    toast.add({ title: "公告已自动保存", color: "success" });
  }
  return true;
});

function saveNoticeOnPageHide() {
  if (
    !dirty.value ||
    validateNotice() ||
    uploadingImages.value > 0 ||
    pendingImageUploads.size > 0
  ) {
    return;
  }

  // 新建公告的普通保存请求尚未返回时不再重复 POST，避免创建两条公告。
  if (noticeId.value === null && (saving.value || activeSave)) {
    return;
  }

  const target =
    noticeId.value === null
      ? "/api/admin/notices"
      : `/api/admin/notices/${noticeId.value}`;

  void fetch(target, {
    method: noticeId.value === null ? "POST" : "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      title: title.value.trim(),
      category: category.value.trim() || null,
      content: content.value,
    }),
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

onMounted(() => {
  window.addEventListener("beforeunload", handleBeforeUnload);
  window.addEventListener("pagehide", saveNoticeOnPageHide);
});

onBeforeUnmount(() => {
  window.removeEventListener("beforeunload", handleBeforeUnload);
  window.removeEventListener("pagehide", saveNoticeOnPageHide);
});
</script>

<template>
  <UDashboardPanel>
    <template #header>
      <UDashboardNavbar :title="isNew ? '新建公告' : '编辑公告'">
        <template #leading>
          <UButton
            to="/admin/notices"
            color="neutral"
            variant="ghost"
            icon="i-lucide-arrow-left"
          >
            返回
          </UButton>
        </template>
        <template #right>
          <UButton
            v-if="noticeId !== null"
            :to="`/notices/${noticeId}`"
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
            @click="saveNotice"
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
          description="支持标题、列表、表格、引用、链接和代码块。在编辑区直接粘贴图片，会自动上传并插入到光标所在位置。"
        />

        <div class="grid gap-3 sm:grid-cols-[minmax(0,1fr)_14rem]">
          <UFormField label="标题" name="title" required>
            <UInput
              v-model="title"
              class="w-full"
              placeholder="请输入公告标题"
            />
          </UFormField>
          <UFormField label="分类" name="category">
            <UInput
              v-model="category"
              class="w-full"
              placeholder="请输入公告分类"
            />
          </UFormField>
        </div>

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
              placeholder="## 标题\n\n在这里编写公告内容……"
              aria-label="公告 Markdown 内容"
              @paste="handleEditorPaste"
            />
          </section>

          <section class="flex min-w-0 flex-col gap-2">
            <h3 class="text-sm font-medium text-highlighted">实时预览</h3>
            <div
              class="max-h-[calc(100vh-24rem)] min-h-72 overflow-y-auto pr-1"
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
