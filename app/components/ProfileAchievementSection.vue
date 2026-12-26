<script setup lang="ts">
type ProfileAchievementItem = {
  id: number;
  title: string;
  date: string;
  raw: any;
};

type ProfileAchievementBreakdown = {
  label: string;
  count: number;
};

const props = withDefaults(
  defineProps<{
    title: string;
    icon: string;
    items: ProfileAchievementItem[];
    emptyTitle: string;
    breakdownLabel: string;
    breakdown?: ProfileAchievementBreakdown[];
    interactive?: boolean;
  }>(),
  { interactive: true, breakdown: () => [] },
);

const emit = defineEmits<{
  select: [item: ProfileAchievementItem];
}>();

const breakdownColors = [
  "bg-amber-400",
  "bg-slate-400",
  "bg-orange-600",
  "bg-sky-400",
  "bg-violet-400",
];

const dateRange = computed(() => {
  const dates = props.items
    .map((item) => item.date)
    .filter(Boolean)
    .sort();
  return {
    earliest: dates[0] || "—",
    latest: dates[dates.length - 1] || "—",
  };
});

function handleSelect(item: ProfileAchievementItem) {
  if (props.interactive) {
    emit("select", item);
  }
}
</script>

<template>
  <section
    v-spotlight
    data-slot="root"
    class="relative h-full overflow-hidden rounded-[28px] border border-default bg-default"
  >
    <div class="flex h-full flex-col p-5 sm:p-8">
      <div class="flex items-start justify-between gap-4">
        <div class="min-w-0">
          <h3
            class="text-xl font-medium leading-tight tracking-tight text-highlighted sm:text-2xl"
          >
            {{ title }}
          </h3>
          <p
            class="mt-1 text-xl font-medium leading-tight tracking-tight text-highlighted sm:text-2xl"
          >
            {{ items.length }} 项成果
          </p>
        </div>
        <UIcon
          :name="icon"
          aria-hidden="true"
          class="size-11 shrink-0 text-amber-400 sm:size-14 dark:text-amber-300"
          :class="!items.length ? 'opacity-45' : ''"
        />
      </div>

      <template v-if="items.length">
        <div v-if="breakdown.length" class="mt-6">
          <p class="text-sm font-medium text-toned">{{ breakdownLabel }}</p>
          <div
            class="mt-2.5 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-toned"
          >
            <span
              v-for="(part, index) in breakdown"
              :key="part.label"
              class="inline-flex items-center gap-1.5"
            >
              <span
                aria-hidden="true"
                class="size-3 shrink-0 rounded-full"
                :class="breakdownColors[index % breakdownColors.length]"
              />
              <span>{{ part.label }}</span>
              <span class="font-medium tabular-nums text-highlighted">
                {{ part.count }}
              </span>
            </span>
          </div>
        </div>

        <div class="mt-6 border-t border-default pt-5">
          <p class="text-sm font-medium text-toned">时间跨度</p>
          <div class="mt-2 grid grid-cols-2 gap-4">
            <div class="min-w-0">
              <p
                class="text-lg font-medium leading-tight tracking-tight text-highlighted tabular-nums sm:text-2xl"
              >
                {{ dateRange.earliest }}
              </p>
              <p class="mt-1.5 text-xs text-muted sm:text-sm">最早成果</p>
            </div>
            <div class="min-w-0 border-l border-default pl-4">
              <p
                class="text-lg font-medium leading-tight tracking-tight text-highlighted tabular-nums sm:text-2xl"
              >
                {{ dateRange.latest }}
              </p>
              <p class="mt-1.5 text-xs text-muted sm:text-sm">最近成果</p>
            </div>
          </div>
        </div>

        <div class="mt-5 space-y-0.5 border-t border-default pt-2">
          <component
            :is="interactive ? 'button' : 'div'"
            v-for="item in items"
            :key="item.id"
            :type="interactive ? 'button' : undefined"
            data-profile-achievement-item
            :class="[
              'group -mx-2 flex w-[calc(100%+1rem)] items-start gap-3 rounded-xl px-2 py-3 text-left',
              interactive
                ? 'cursor-pointer transition-colors hover:bg-elevated/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary'
                : '',
            ]"
            @click="handleSelect(item)"
          >
            <span class="min-w-0 flex-1">
              <span
                :class="[
                  'block text-sm font-semibold leading-6 tracking-tight text-highlighted sm:text-[15px]',
                  interactive
                    ? 'transition-colors group-hover:text-primary dark:group-hover:text-blue-300'
                    : '',
                ]"
              >
                {{ item.title }}
              </span>
              <span
                class="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs leading-5 text-muted"
              >
                <span class="whitespace-nowrap tabular-nums">{{ item.date }}</span>
                <slot name="meta" :item="item.raw" />
              </span>
            </span>

            <UIcon
              v-if="interactive"
              name="i-lucide-arrow-right"
              class="mt-0.5 size-4 shrink-0 text-muted/60 transition-colors group-hover:text-primary sm:size-5 dark:group-hover:text-blue-300"
            />
          </component>
        </div>
      </template>

      <div
        v-else
        class="mt-6 flex flex-1 items-center border-t border-default pt-5 text-sm text-muted"
      >
        {{ emptyTitle }}
      </div>
    </div>
  </section>
</template>
