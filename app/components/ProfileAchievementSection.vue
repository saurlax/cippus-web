<script setup lang="ts">
type ProfileAchievementItem = {
  id: number;
  title: string;
  dateLabel: string;
  date: string;
  raw: any;
};

const props = withDefaults(
  defineProps<{
    title: string;
    emoji: string;
    icon: string;
    items: ProfileAchievementItem[];
    emptyTitle: string;
    interactive?: boolean;
  }>(),
  { interactive: true },
);

const emit = defineEmits<{
  select: [item: ProfileAchievementItem];
}>();

function handleSelect(item: ProfileAchievementItem) {
  if (props.interactive) {
    emit("select", item);
  }
}
</script>

<template>
  <section class="space-y-3">
    <div class="flex items-center gap-2.5">
      <h2
        class="flex items-center gap-2 text-lg font-semibold tracking-tight text-highlighted"
      >
        <span aria-hidden="true" class="text-[1.25em] leading-none">
          {{ emoji }}
        </span>
        <span>{{ title }}</span>
      </h2>
      <span
        v-if="items.length"
        class="rounded-full bg-elevated px-2 py-0.5 text-[11px] font-medium leading-4 text-muted tabular-nums"
      >
        {{ items.length }} 项
      </span>
    </div>

    <div
      v-if="items.length"
      v-spotlight
      class="grid gap-3 lg:grid-cols-2"
    >
      <component
        v-for="item in items"
        :key="item.id"
        :is="interactive ? 'button' : 'div'"
        :type="interactive ? 'button' : undefined"
        data-slot="root"
        :class="[
          'group relative flex h-full w-full items-center gap-3 overflow-hidden rounded-2xl border border-default bg-default px-4 py-4 text-left sm:gap-5 sm:px-6 sm:py-5',
          interactive
            ? 'cursor-pointer transition duration-300 hover:border-primary/20 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary dark:hover:border-blue-300/25'
            : '',
        ]"
        @click="handleSelect(item)"
      >
        <span
          aria-hidden="true"
          class="flex size-10 shrink-0 items-center justify-center rounded-xl bg-elevated text-primary ring-1 ring-default sm:size-11 dark:text-blue-300"
        >
          <UIcon :name="icon" class="size-5" />
        </span>

        <span class="min-w-0 flex-1">
          <span
            :class="[
              'block text-sm font-semibold leading-6 tracking-tight text-highlighted sm:text-base',
              interactive
                ? 'transition-colors group-hover:text-primary dark:group-hover:text-blue-300'
                : '',
            ]"
          >
            {{ item.title }}
          </span>
          <span
            class="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-xs leading-5 text-muted sm:text-sm"
          >
            <span class="whitespace-nowrap">
              {{ item.dateLabel }}：{{ item.date }}
            </span>
            <span class="flex flex-wrap items-center gap-1.5">
              <slot name="badges" :item="item.raw" />
            </span>
          </span>
        </span>

        <UIcon
          v-if="interactive"
          name="i-lucide-arrow-right"
          class="size-4 shrink-0 text-muted/60 transition-colors group-hover:text-primary sm:size-5 dark:group-hover:text-blue-300"
        />
      </component>
    </div>

    <div
      v-else
      class="rounded-2xl border border-dashed border-default bg-elevated/10 px-6 py-6"
    >
      <UEmpty variant="naked" :title="emptyTitle" />
    </div>
  </section>
</template>
