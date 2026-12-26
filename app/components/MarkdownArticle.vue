<script setup lang="ts">
type MarkdownTocLink = {
  id?: string;
  text?: string;
  depth?: number;
  children?: MarkdownTocLink[];
};

type FlatMarkdownTocLink = {
  id: string;
  text: string;
  depth: number;
};

const props = withDefaults(
  defineProps<{
    content: string;
    showToc?: boolean;
    tocLabel?: string;
  }>(),
  { showToc: true, tocLabel: "Q&A 目录" },
);

// 只渲染 Markdown 语法，不执行内容中的原始 HTML。
const markdownParserOptions = {
  rehype: {
    options: { allowDangerousHtml: false },
    plugins: { "rehype-raw": false as const },
  },
};

function flattenTocLinks(
  links: MarkdownTocLink[] | undefined,
): FlatMarkdownTocLink[] {
  const result: FlatMarkdownTocLink[] = [];

  for (const link of links || []) {
    if (link.id && link.text) {
      result.push({
        id: link.id,
        text: link.text,
        depth: link.depth || 2,
      });
    }
    if (link.children?.length) {
      result.push(...flattenTocLinks(link.children));
    }
  }

  return result;
}

function getTocLinks(links: MarkdownTocLink[] | undefined) {
  return props.showToc ? flattenTocLinks(links) : [];
}

function getLayoutClass(links: MarkdownTocLink[] | undefined) {
  return getTocLinks(links).length
    ? "lg:grid-cols-[auto_minmax(0,1fr)] lg:items-start lg:gap-4"
    : "";
}
</script>

<template>
  <MDC
    v-if="content.trim()"
    :value="content"
    :partial="false"
    :parser-options="markdownParserOptions"
    v-slot="{ toc, body, data }"
  >
    <div class="grid gap-6" :class="getLayoutClass(toc?.links)">
      <aside
        v-if="getTocLinks(toc?.links).length"
        class="min-w-0 lg:sticky lg:top-24 lg:max-w-60"
      >
        <nav
          :aria-label="tocLabel"
          class="rounded-2xl border border-default bg-elevated/30 p-3 lg:border-0 lg:bg-transparent lg:p-0"
        >
          <p
            class="mb-2 flex items-center gap-1.5 px-2 text-xs font-semibold tracking-wide text-muted"
          >
            <UIcon name="i-lucide-list" class="size-3.5" />
            目录
          </p>
          <div
            class="max-h-52 space-y-0.5 overflow-y-auto pr-1 lg:max-h-[calc(100vh-8rem)]"
          >
            <a
              v-for="link in getTocLinks(toc?.links)"
              :key="link.id"
              :href="`#${link.id}`"
              class="group flex items-start gap-2 rounded-lg px-2.5 py-1.5 text-sm leading-5 text-muted transition-colors hover:bg-elevated hover:text-highlighted focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary"
              :class="link.depth >= 3 ? 'pl-5 text-[13px]' : ''"
            >
              <span
              class="mt-[7px] size-1 shrink-0 rounded-full bg-primary/35 transition-colors group-hover:bg-primary"
              />
              <span class="min-w-0 break-words">{{ link.text }}</span>
            </a>
          </div>
        </nav>
      </aside>

      <article
        class="min-w-0 rounded-2xl border border-default bg-default p-5 sm:p-8 lg:p-10"
      >
        <MDCRenderer v-if="body" :body="body" :data="data" />
      </article>
    </div>
  </MDC>
  <slot v-else name="empty" />
</template>
