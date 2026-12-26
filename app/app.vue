<script setup lang="ts">
import { zh_cn } from "@nuxt/ui/locale";
const appConfig = useAppConfig();
useHead({
  titleTemplate: (title) =>
    title ? `${title} - ${appConfig.title}` : appConfig.title,
});
</script>

<template>
  <UApp :locale="zh_cn">
    <NuxtLayout>
      <NuxtPage />
    </NuxtLayout>
  </UApp>
</template>

<style>
@import "tailwindcss";
@import "@nuxt/ui";

@theme {
  --color-primary: #0b1876;
}

/* 深色模式使用纯黑底、石墨层级和白色主色，避免默认蓝灰色与深蓝主色叠加。 */
.dark {
  --ui-bg: #000000;
  --ui-bg-muted: #0a0a0a;
  --ui-bg-elevated: #111111;
  --ui-bg-accented: #1c1c1c;
  --ui-border: #242424;
  --ui-border-muted: #333333;
  --ui-border-accented: #404040;
  --ui-text-dimmed: #737373;
  --ui-text-muted: #a3a3a3;
  --ui-text-toned: #d4d4d4;
  --ui-text: #e5e5e5;
  --ui-text-highlighted: #ffffff;
  --ui-text-inverted: #090909;
  --ui-primary: #ffffff;
  --color-primary: #ffffff;
  --ui-color-primary-50: #fafafa;
  --ui-color-primary-100: #f5f5f5;
  --ui-color-primary-200: #e5e5e5;
  --ui-color-primary-300: #d4d4d4;
  --ui-color-primary-400: #ffffff;
  --ui-color-primary-500: #ffffff;
  --ui-color-primary-600: #e5e5e5;
  --ui-color-primary-700: #d4d4d4;
  --ui-color-primary-800: #a3a3a3;
  --ui-color-primary-900: #737373;
  --ui-color-primary-950: #525252;
  --ui-color-neutral-50: #fafafa;
  --ui-color-neutral-100: #f5f5f5;
  --ui-color-neutral-200: #e5e5e5;
  --ui-color-neutral-300: #d4d4d4;
  --ui-color-neutral-400: #a3a3a3;
  --ui-color-neutral-500: #737373;
  --ui-color-neutral-600: #525252;
  --ui-color-neutral-700: #404040;
  --ui-color-neutral-800: #262626;
  --ui-color-neutral-900: #171717;
  --ui-color-neutral-950: #0a0a0a;
}

/* 卡片跟随鼠标的聚光：画在卡片背景之上、内容之下，由 v-spotlight 指令写入坐标。
   光斑大小与强度可用 --spotlight-size / --spotlight-strength 调整。 */
[data-spotlight-active] {
  background-image: radial-gradient(
    var(--spotlight-size, 400px) var(--spotlight-size, 400px) at
      var(--spotlight-x, 0px) var(--spotlight-y, 0px),
    color-mix(in oklab, var(--spotlight-color, #c084fc) var(--spotlight-strength, 12%), transparent),
    transparent 70%
  );
  background-repeat: no-repeat;
}
</style>
