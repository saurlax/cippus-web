<script setup lang="ts">
const props = defineProps<{
  evidences: string[];
}>();

const open = ref(false);
const currentIndex = ref(0);
const viewportRef = ref<HTMLElement | null>(null);
const imageLoaded = ref(false);
const imageError = ref(false);
const naturalSize = reactive({ width: 0, height: 0 });
const viewportSize = reactive({ width: 0, height: 0 });
const zoomScale = ref(1);
const offsetX = ref(0);
const offsetY = ref(0);
const fitLocked = ref(true);
const isDragging = ref(false);
let dragStart = { x: 0, y: 0, offsetX: 0, offsetY: 0 };
let activePointerId: number | null = null;
let resizeObserver: ResizeObserver | null = null;

const VIEWPORT_INSET = 24;
const ZOOM_STEP = 1.25;

const currentPathname = computed(() => props.evidences[currentIndex.value] || "");
const currentEvidenceUrl = computed(() =>
  currentPathname.value ? getEvidenceUrl(currentPathname.value) : "",
);
const downloadFileName = computed(
  () => currentPathname.value.split("/").pop() || "image",
);
const fitScale = computed(() => {
  if (
    !naturalSize.width ||
    !naturalSize.height ||
    !viewportSize.width ||
    !viewportSize.height
  ) {
    return 1;
  }

  return Math.min(
    Math.max(1, viewportSize.width - VIEWPORT_INSET * 2) / naturalSize.width,
    Math.max(1, viewportSize.height - VIEWPORT_INSET * 2) / naturalSize.height,
    1,
  );
});
const maxScale = computed(() => Math.max(fitScale.value * 8, 4));
const zoomPercent = computed(() => Math.round(zoomScale.value * 100));
const isAtFit = computed(() => fitLocked.value);
const isAtMax = computed(() => zoomScale.value >= maxScale.value - 0.001);
const canPan = computed(
  () =>
    naturalSize.width * zoomScale.value > viewportSize.width + 1 ||
    naturalSize.height * zoomScale.value > viewportSize.height + 1,
);
const imageStyle = computed(() => ({
  transform: `translate3d(${offsetX.value}px, ${offsetY.value}px, 0) scale(${zoomScale.value})`,
  visibility: imageLoaded.value ? ("visible" as const) : ("hidden" as const),
}));

function getEvidenceUrl(pathname: string) {
  return `/images/${pathname}`;
}

function clampOffsets() {
  const maxX = Math.max(
    0,
    (naturalSize.width * zoomScale.value - viewportSize.width) / 2,
  );
  const maxY = Math.max(
    0,
    (naturalSize.height * zoomScale.value - viewportSize.height) / 2,
  );

  offsetX.value = Math.min(maxX, Math.max(-maxX, offsetX.value));
  offsetY.value = Math.min(maxY, Math.max(-maxY, offsetY.value));
}

function resetToFit() {
  zoomScale.value = fitScale.value;
  offsetX.value = 0;
  offsetY.value = 0;
  fitLocked.value = true;
}

function getViewportAnchor(clientX: number, clientY: number) {
  const viewport = viewportRef.value;
  if (!viewport) {
    return { x: 0, y: 0 };
  }

  const rect = viewport.getBoundingClientRect();
  return {
    x: clientX - rect.left - rect.width / 2,
    y: clientY - rect.top - rect.height / 2,
  };
}

// 围绕锚点缩放，保持锚点下方的图片位置不变。
function applyScale(nextScale: number, anchorX = 0, anchorY = 0) {
  if (!imageLoaded.value) {
    return;
  }

  const next = Math.min(maxScale.value, Math.max(fitScale.value, nextScale));
  const previous = zoomScale.value;
  if (Math.abs(next - previous) < 0.0001) {
    return;
  }

  const ratio = next / previous;
  offsetX.value = anchorX - (anchorX - offsetX.value) * ratio;
  offsetY.value = anchorY - (anchorY - offsetY.value) * ratio;
  zoomScale.value = next;
  fitLocked.value = Math.abs(next - fitScale.value) < 0.001;

  if (fitLocked.value) {
    offsetX.value = 0;
    offsetY.value = 0;
  }
  clampOffsets();
}

function zoomBy(factor: number) {
  applyScale(zoomScale.value * factor);
}

function onDoubleClick(event: MouseEvent) {
  if (!imageLoaded.value) {
    return;
  }

  if (fitLocked.value) {
    const anchor = getViewportAnchor(event.clientX, event.clientY);
    applyScale(1, anchor.x, anchor.y);
    return;
  }

  resetToFit();
}

function onWheel(event: WheelEvent) {
  if (!imageLoaded.value) {
    return;
  }

  const delta = event.deltaMode === 1 ? event.deltaY * 16 : event.deltaY;
  const factor = Math.exp(-delta * 0.0015);
  const anchor = getViewportAnchor(event.clientX, event.clientY);
  applyScale(zoomScale.value * factor, anchor.x, anchor.y);
}

function onPointerDown(event: PointerEvent) {
  if (event.button !== 0 || !imageLoaded.value || !canPan.value) {
    return;
  }

  const viewport = viewportRef.value;
  if (!viewport) {
    return;
  }

  event.preventDefault();
  isDragging.value = true;
  activePointerId = event.pointerId;
  dragStart = {
    x: event.clientX,
    y: event.clientY,
    offsetX: offsetX.value,
    offsetY: offsetY.value,
  };
  try {
    viewport.setPointerCapture(event.pointerId);
  } catch {}
}

function onPointerMove(event: PointerEvent) {
  if (!isDragging.value || event.pointerId !== activePointerId) {
    return;
  }

  event.preventDefault();
  offsetX.value = dragStart.offsetX + event.clientX - dragStart.x;
  offsetY.value = dragStart.offsetY + event.clientY - dragStart.y;
  fitLocked.value = false;
  clampOffsets();
}

function onPointerEnd(event: PointerEvent) {
  if (!isDragging.value || event.pointerId !== activePointerId) {
    return;
  }

  isDragging.value = false;
  activePointerId = null;
  if (viewportRef.value?.hasPointerCapture(event.pointerId)) {
    viewportRef.value.releasePointerCapture(event.pointerId);
  }
}

function onKeydown(event: KeyboardEvent) {
  if (event.ctrlKey || event.metaKey || event.altKey) {
    return;
  }

  switch (event.key) {
    case "ArrowLeft":
      event.preventDefault();
      switchImage(-1);
      break;
    case "ArrowRight":
      event.preventDefault();
      switchImage(1);
      break;
    case "+":
    case "=":
      event.preventDefault();
      zoomBy(ZOOM_STEP);
      break;
    case "-":
    case "_":
      event.preventDefault();
      zoomBy(1 / ZOOM_STEP);
      break;
    case "0":
      event.preventDefault();
      resetToFit();
      break;
    case "1":
      event.preventDefault();
      applyScale(1);
      break;
  }
}

function syncViewportSize(viewport: HTMLElement) {
  const width = viewport.clientWidth;
  const height = viewport.clientHeight;
  if (width === viewportSize.width && height === viewportSize.height) {
    return;
  }

  viewportSize.width = width;
  viewportSize.height = height;
  if (!imageLoaded.value) {
    return;
  }

  if (fitLocked.value || zoomScale.value < fitScale.value) {
    resetToFit();
  } else {
    clampOffsets();
  }
}

function resetImageState() {
  if (activePointerId !== null) {
    try {
      viewportRef.value?.releasePointerCapture(activePointerId);
    } catch {}
  }
  activePointerId = null;
  isDragging.value = false;
  imageLoaded.value = false;
  imageError.value = false;
  naturalSize.width = 0;
  naturalSize.height = 0;
  zoomScale.value = 1;
  offsetX.value = 0;
  offsetY.value = 0;
  fitLocked.value = true;
}

function openImage(index: number) {
  currentIndex.value = index;
  resetImageState();
  open.value = true;
}

function switchImage(step: number) {
  if (props.evidences.length < 2) {
    return;
  }

  currentIndex.value =
    (currentIndex.value + step + props.evidences.length) % props.evidences.length;
  resetImageState();
}

function preloadNeighborImages() {
  if (!import.meta.client || props.evidences.length < 2) {
    return;
  }

  for (const step of [-1, 1]) {
    const index =
      (currentIndex.value + step + props.evidences.length) % props.evidences.length;
    const pathname = props.evidences[index];
    if (pathname) {
      new Image().src = getEvidenceUrl(pathname);
    }
  }
}

function onImageLoad(event: Event) {
  const image = event.target as HTMLImageElement;
  naturalSize.width = image.naturalWidth;
  naturalSize.height = image.naturalHeight;
  imageLoaded.value = true;
  imageError.value = false;
  if (viewportRef.value) {
    syncViewportSize(viewportRef.value);
  }
  resetToFit();
  preloadNeighborImages();
}

function onImageError() {
  imageLoaded.value = false;
  imageError.value = true;
}

function focusViewport() {
  viewportRef.value?.focus();
}

watch(viewportRef, (viewport, previousViewport) => {
  if (previousViewport) {
    resizeObserver?.unobserve(previousViewport);
  }
  if (viewport && resizeObserver) {
    resizeObserver.observe(viewport);
    syncViewportSize(viewport);
  }
});

onMounted(() => {
  resizeObserver = new ResizeObserver((entries) => {
    const entry = entries[0];
    if (!entry || !(entry.target instanceof HTMLElement)) {
      return;
    }

    syncViewportSize(entry.target);
  });
  if (viewportRef.value) {
    resizeObserver.observe(viewportRef.value);
    syncViewportSize(viewportRef.value);
  }
});

onBeforeUnmount(() => {
  resizeObserver?.disconnect();
  resizeObserver = null;
});
</script>

<template>
  <UPageGrid v-if="evidences.length" cols="2 sm:3">
    <button
      v-for="(pathname, index) in evidences"
      :key="`${pathname}-${index}`"
      type="button"
      class="rounded"
      @click="openImage(index)"
    >
      <img
        :src="getEvidenceUrl(pathname)"
        alt="evidence"
        class="h-32 w-full rounded object-cover"
      />
    </button>
  </UPageGrid>
  <p v-else class="text-sm text-muted">暂无附件</p>

  <UModal
    v-model:open="open"
    title="图片预览"
    fullscreen
    :close="false"
    :ui="{
      overlay: 'bg-black/85',
      content: 'bg-neutral-950 text-neutral-100',
    }"
    @after:enter="focusViewport"
  >
    <template #content="{ close }">
      <div
        class="flex h-dvh w-screen flex-col overflow-hidden bg-neutral-950 text-neutral-100"
        @keydown="onKeydown"
      >
        <header
          class="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-white/10 px-3 sm:px-5"
        >
          <div class="flex min-w-0 items-center gap-2 text-sm">
            <UIcon name="i-lucide-image" class="size-4 text-white/60" />
            <span class="font-medium text-white/90">图片预览</span>
            <span
              v-if="evidences.length > 1"
              class="text-white/50 tabular-nums"
            >
              {{ currentIndex + 1 }} / {{ evidences.length }}
            </span>
          </div>

          <div class="flex items-center gap-1">
            <a
              :href="currentEvidenceUrl"
              :download="downloadFileName"
              class="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-sm font-medium text-white/85 transition hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              <UIcon name="i-lucide-download" class="size-4" />
              下载原图
            </a>
            <UButton
              icon="i-lucide-x"
              color="neutral"
              variant="ghost"
              class="text-white/80 hover:bg-white/10 hover:text-white"
              aria-label="关闭图片预览"
              @click="close"
            />
          </div>
        </header>

        <div
          ref="viewportRef"
          class="relative min-h-0 flex-1 overflow-hidden touch-none select-none outline-none"
          :class="
            isDragging
              ? 'cursor-grabbing'
              : canPan
                ? 'cursor-grab'
                : imageLoaded
                  ? 'cursor-zoom-in'
                  : ''
          "
          role="group"
          aria-label="图片查看与缩放区域"
          tabindex="0"
          @wheel.prevent="onWheel"
          @dblclick="onDoubleClick"
          @pointerdown="onPointerDown"
          @pointermove="onPointerMove"
          @pointerup="onPointerEnd"
          @pointercancel="onPointerEnd"
        >
          <div
            class="pointer-events-none absolute inset-0 flex items-center justify-center"
          >
            <img
              v-show="imageLoaded"
              :src="currentEvidenceUrl"
              :alt="`佐证材料图片 ${currentIndex + 1}`"
              class="max-h-none max-w-none shrink-0 origin-center select-none will-change-transform"
              :style="imageStyle"
              draggable="false"
              @load="onImageLoad"
              @error="onImageError"
            />
          </div>

          <div
            v-if="!imageLoaded && !imageError"
            class="pointer-events-none absolute inset-0 flex items-center justify-center"
          >
            <UIcon
              name="i-lucide-loader-circle"
              class="size-8 animate-spin text-white/60"
            />
          </div>
          <div
            v-else-if="imageError"
            class="absolute inset-0 flex flex-col items-center justify-center gap-2 text-white/60"
          >
            <UIcon name="i-lucide-image-off" class="size-8" />
            <p class="text-sm">图片加载失败</p>
          </div>
        </div>

        <footer
          class="flex h-16 shrink-0 items-center justify-center gap-2 border-t border-white/10 px-3"
        >
          <UButton
            v-if="evidences.length > 1"
            icon="i-lucide-chevron-left"
            color="neutral"
            variant="ghost"
            class="text-white/80 hover:bg-white/10 hover:text-white"
            aria-label="上一张"
            @click="switchImage(-1)"
          />

          <div
            class="flex items-center gap-0.5 rounded-full border border-white/10 bg-white/5 p-1"
          >
            <UButton
              icon="i-lucide-minus"
              color="neutral"
              variant="ghost"
              size="sm"
              class="rounded-full text-white/85 hover:bg-white/10 hover:text-white"
              aria-label="缩小"
              :disabled="!imageLoaded || isAtFit"
              @click="zoomBy(1 / ZOOM_STEP)"
            />
            <span
              class="w-12 text-center text-xs font-medium text-white/75 tabular-nums"
              title="当前显示比例（相对原图）"
            >
              {{ zoomPercent }}%
            </span>
            <UButton
              icon="i-lucide-plus"
              color="neutral"
              variant="ghost"
              size="sm"
              class="rounded-full text-white/85 hover:bg-white/10 hover:text-white"
              aria-label="放大"
              :disabled="!imageLoaded || isAtMax"
              @click="zoomBy(ZOOM_STEP)"
            />
            <div class="mx-1 h-4 w-px bg-white/15" />
            <UButton
              label="适应"
              color="neutral"
              variant="ghost"
              size="sm"
              class="rounded-full text-xs text-white/75 hover:bg-white/10 hover:text-white"
              :disabled="!imageLoaded || isAtFit"
              @click="resetToFit"
            />
          </div>

          <UButton
            v-if="evidences.length > 1"
            icon="i-lucide-chevron-right"
            color="neutral"
            variant="ghost"
            class="text-white/80 hover:bg-white/10 hover:text-white"
            aria-label="下一张"
            @click="switchImage(1)"
          />
        </footer>
      </div>
    </template>
  </UModal>
</template>
