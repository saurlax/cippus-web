import type { ObjectDirective } from "vue";

const CARD_SELECTOR = '[data-slot="root"]';
const ACTIVE_ATTRIBUTE = "data-spotlight-active";
const SPOTLIGHT_COLORS = ["#c084fc", "#7dd3fc", "#86efac"] as const;
const DARK_SPOTLIGHT_COLORS = ["#ffffff", "#d4d4d4", "#a3a3a3"] as const;
let spotlightColorIndex = 0;

const cleanups = new WeakMap<HTMLElement, () => void>();

function takeNextSpotlightColor(isDark: boolean) {
  const palette = isDark ? DARK_SPOTLIGHT_COLORS : SPOTLIGHT_COLORS;
  const color = palette[spotlightColorIndex] ?? palette[0];
  spotlightColorIndex = (spotlightColorIndex + 1) % palette.length;
  return color;
}

// 挂在卡片容器上：鼠标进入一张卡片时，从全局色板取下一个颜色并写入指针坐标。
// 同一张卡片内移动只更新坐标；移出后再次进入会切换到下一个颜色。
// 光斑本身由 app.vue 里的 [data-spotlight-active] 规则绘制，不改变布局与点击层。
const spotlight: ObjectDirective<HTMLElement> = {
  mounted(el) {
    if (import.meta.server) {
      return;
    }

    let activeCard: HTMLElement | null = null;
    let frame = 0;
    let pendingEvent: PointerEvent | null = null;

    const clearActive = () => {
      activeCard?.removeAttribute(ACTIVE_ATTRIBUTE);
      activeCard = null;
    };

    const paint = () => {
      frame = 0;
      const event = pendingEvent;
      pendingEvent = null;

      if (!event) {
        return;
      }

      const target = event.target instanceof Element ? event.target : null;
      const card = target?.closest<HTMLElement>(CARD_SELECTOR) || null;

      // 光标落在卡片之外（例如网格间隙）时，命中到的是容器外层的祖先节点
      if (!card || !el.contains(card)) {
        clearActive();
        return;
      }

      if (card !== activeCard) {
        clearActive();
        activeCard = card;
        card.style.setProperty(
          "--spotlight-color",
          takeNextSpotlightColor(
            document.documentElement.classList.contains("dark"),
          ),
        );
      }

      const rect = card.getBoundingClientRect();
      card.style.setProperty("--spotlight-x", `${event.clientX - rect.left}px`);
      card.style.setProperty("--spotlight-y", `${event.clientY - rect.top}px`);
      card.setAttribute(ACTIVE_ATTRIBUTE, "");
    };

    const onPointerMove = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") {
        return;
      }

      pendingEvent = event;
      if (!frame) {
        frame = requestAnimationFrame(paint);
      }
    };

    const onPointerLeave = () => {
      pendingEvent = null;
      if (frame) {
        cancelAnimationFrame(frame);
        frame = 0;
      }
      clearActive();
    };

    el.addEventListener("pointermove", onPointerMove, { passive: true });
    el.addEventListener("pointerleave", onPointerLeave, { passive: true });

    cleanups.set(el, () => {
      el.removeEventListener("pointermove", onPointerMove);
      el.removeEventListener("pointerleave", onPointerLeave);
      if (frame) {
        cancelAnimationFrame(frame);
      }
      clearActive();
    });
  },
  unmounted(el) {
    if (import.meta.server) {
      return;
    }

    cleanups.get(el)?.();
    cleanups.delete(el);
  },
};

export default defineNuxtPlugin((nuxtApp) => {
  nuxtApp.vueApp.directive("spotlight", spotlight);
});
