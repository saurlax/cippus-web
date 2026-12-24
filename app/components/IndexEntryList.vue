<script setup lang="ts">
type IndexEntry = {
  id: number | string;
  title: string;
  description?: string | null;
  date: string | Date;
  to: string;
};

withDefaults(
  defineProps<{
    items: IndexEntry[];
    emptyTitle?: string;
    emptyIcon?: string;
  }>(),
  {
    emptyTitle: "暂无内容",
    emptyIcon: "i-lucide-inbox",
  },
);

function getDateParts(value: string | Date) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return { day: "--", yearMonth: "" };
  }

  const parts = new Intl.DateTimeFormat("zh-CN", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const getPart = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value || "";

  return {
    day: getPart("day"),
    yearMonth: `${getPart("year")}.${getPart("month")}`,
  };
}
</script>

<template>
  <div
    v-if="items.length"
    v-spotlight
    class="space-y-3 sm:space-y-4"
    style="--spotlight-color: #c084fc; --spotlight-strength: 22%"
  >
    <NuxtLink
      v-for="item in items"
      :key="item.id"
      :to="item.to"
      data-slot="root"
      class="group relative block overflow-hidden rounded-2xl border border-default bg-default px-4 py-5 transition duration-300 hover:border-primary/20 hover:shadow-md sm:px-8 sm:py-7 dark:hover:border-blue-300/25"
    >
      <div
        class="relative grid grid-cols-[3.5rem_minmax(0,1fr)_auto] items-center gap-x-3 sm:grid-cols-[5rem_1.5rem_minmax(0,1fr)_auto] sm:gap-x-5"
      >
        <time
          :datetime="String(item.date)"
          class="flex flex-col items-center tabular-nums"
        >
          <span
            class="text-4xl font-light leading-none tracking-tight text-primary sm:text-5xl dark:text-blue-300"
          >
            {{ getDateParts(item.date).day }}
          </span>
          <span
            class="mt-2 text-[11px] font-medium leading-none tracking-wide text-primary/65 sm:text-xs dark:text-blue-200/70"
          >
            {{ getDateParts(item.date).yearMonth }}
          </span>
        </time>

        <span
          aria-hidden="true"
          class="hidden text-3xl font-extralight leading-none text-muted/50 sm:block"
        >
          /
        </span>

        <div class="min-w-0">
          <h2
            class="text-base font-medium leading-7 tracking-tight text-highlighted transition-colors group-hover:text-primary sm:text-lg dark:group-hover:text-blue-300"
          >
            {{ item.title }}
          </h2>
          <p
            v-if="item.description"
            class="mt-1 line-clamp-1 text-xs leading-5 text-muted sm:text-sm sm:leading-6"
          >
            {{ item.description }}
          </p>
        </div>

        <UIcon
          name="i-lucide-arrow-right"
          class="size-4 shrink-0 text-muted/60 transition duration-200 group-hover:translate-x-1 group-hover:text-primary sm:size-5 dark:group-hover:text-blue-300"
        />
      </div>
    </NuxtLink>
  </div>
  <UEmpty v-else variant="naked" :icon="emptyIcon" :title="emptyTitle" />
</template>
