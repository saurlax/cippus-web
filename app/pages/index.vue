<script setup lang="ts">
import { markdownToPlainText } from "~/utils/markdown-text";

const appConfig = useAppConfig();
const keyword = ref("");

const { data: activities } = await useFetch<any[]>("/api/activities");
const { data: notices } = await useFetch<any[]>("/api/notices");

const now = useState("home-now", () => Date.now());
const DAY_MS = 24 * 60 * 60 * 1000;
let nowTimer: ReturnType<typeof setInterval> | undefined;

const ongoingActivities = computed(() =>
  (activities.value || [])
    .filter((activity: any) => {
      const end = new Date(activity.endDate).getTime();
      return Number.isFinite(end) && now.value <= end;
    })
    .sort(
      (a: any, b: any) =>
        new Date(a.endDate).getTime() - new Date(b.endDate).getTime(),
    )
    .map((activity: any) => ({
      ...activity,
      daysRemaining: Math.max(
        0,
        Math.ceil(
          (new Date(activity.endDate).getTime() - now.value) / DAY_MS,
        ),
      ),
    })),
);

const latestNotices = computed(() =>
  [...(notices.value || [])]
    .sort(
      (a: any, b: any) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    )
    .slice(0, 3),
);

const noticeGridClass = computed(() =>
  latestNotices.value.length >= 3 ? "md:grid-cols-3" : "md:grid-cols-2",
);

function formatDate(value: unknown) {
  const date = new Date(String(value || ""));
  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}.${month}.${day}`;
}

function getNoticeExcerpt(content: unknown) {
  const text = markdownToPlainText(String(content || ""));
  return text.length > 160 ? `${text.slice(0, 160)}…` : text;
}

function search() {
  navigateTo({ path: "/search", query: { q: keyword.value } });
}

onMounted(() => {
  nowTimer = setInterval(() => {
    now.value = Date.now();
  }, 60_000);
});

onBeforeUnmount(() => {
  if (nowTimer) {
    clearInterval(nowTimer);
  }
});
</script>

<template>
  <UContainer class="pb-20 sm:pb-28">
    <UPageCTA
      variant="naked"
      :title="appConfig.title"
      :description="appConfig.description"
      orientation="horizontal"
    >
      <img src="/logo.svg" alt="logo" />

      <template #links>
        <UFieldGroup class="w-full max-w-2xl">
          <UInput
            v-model="keyword"
            class="w-full"
            size="xl"
            icon="i-lucide-search"
            placeholder="搜索公告、竞赛或用户"
            @keydown.enter="search"
          />
          <UButton size="xl" icon="i-lucide-search" label="搜索" @click="search" />
        </UFieldGroup>
      </template>
    </UPageCTA>

    <div class="space-y-16 px-6 sm:px-12 lg:px-16">
      <section aria-labelledby="ongoing-activities-heading">
        <div class="mb-5 flex items-center justify-between gap-4">
          <div class="flex items-center gap-3">
            <span
              class="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary dark:bg-white/10 dark:text-white"
            >
              <UIcon name="i-lucide-calendar-clock" class="size-[18px]" />
            </span>
            <h2
              id="ongoing-activities-heading"
              class="text-xl font-semibold tracking-tight text-highlighted sm:text-2xl"
            >
              进行中的活动
            </h2>
          </div>
          <UButton
            to="/activities"
            label="查看全部"
            color="neutral"
            variant="ghost"
            size="sm"
            trailing-icon="i-lucide-arrow-right"
          />
        </div>

        <div
          v-if="ongoingActivities.length"
          v-spotlight
          class="space-y-4"
          style="--spotlight-color: #c084fc; --spotlight-strength: 22%"
        >
          <NuxtLink
            v-for="activity in ongoingActivities"
            :key="activity.id"
            :to="`/activities/${activity.id}`"
            data-slot="root"
            class="group relative block overflow-hidden rounded-2xl border border-default bg-default px-6 py-7 transition duration-300 hover:border-primary/20 hover:shadow-md sm:px-8 sm:py-8 dark:hover:border-blue-300/25"
          >
            <div
              class="relative flex flex-col gap-6 md:flex-row md:items-center md:justify-between"
            >
              <div class="min-w-0 space-y-3">
                <div class="flex flex-wrap items-center gap-2.5 text-xs">
                  <span
                    class="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-2.5 py-1 font-medium text-emerald-700 ring-1 ring-emerald-500/20 dark:bg-emerald-400/10 dark:text-emerald-300 dark:ring-emerald-400/20"
                  >
                    <span
                      class="size-1.5 rounded-full bg-emerald-500 dark:bg-emerald-300"
                    />
                    进行中
                  </span>
                  <span
                    v-if="activity.daysRemaining > 0"
                    class="font-medium text-muted"
                  >
                    还剩 {{ activity.daysRemaining }} 天
                  </span>
                  <span v-else class="font-medium text-muted">今天截止</span>
                </div>

                <div class="space-y-1.5">
                  <h3
                    class="text-xl font-semibold tracking-tight text-highlighted transition-colors group-hover:text-primary sm:text-2xl dark:group-hover:text-blue-300"
                  >
                    {{ activity.name }}
                  </h3>
                  <p
                    v-if="activity.description"
                    class="line-clamp-2 max-w-2xl text-sm leading-6 text-muted"
                  >
                    {{ activity.description }}
                  </p>
                </div>
              </div>

              <div
                class="flex shrink-0 flex-wrap items-center gap-x-5 gap-y-3 md:flex-col md:items-end md:gap-3"
              >
                <div
                  class="inline-flex items-center gap-2 text-sm text-muted"
                >
                  <UIcon name="i-lucide-calendar-range" class="size-4" />
                  <span class="tabular-nums">
                    {{ formatDate(activity.startDate) }} —
                    {{ formatDate(activity.endDate) }}
                  </span>
                </div>
                <span
                  class="inline-flex items-center gap-1.5 rounded-full bg-primary/5 px-4 py-2 text-sm font-medium text-primary ring-1 ring-primary/15 transition-colors group-hover:bg-primary group-hover:text-white dark:bg-white/5 dark:text-blue-200 dark:ring-white/10 dark:group-hover:bg-blue-300 dark:group-hover:text-slate-950"
                >
                  查看活动
                  <UIcon
                    name="i-lucide-arrow-right"
                    class="size-4 transition-transform duration-200 group-hover:translate-x-0.5"
                  />
                </span>
              </div>
            </div>
          </NuxtLink>
        </div>
        <UEmpty
          v-else
          variant="naked"
          icon="i-lucide-calendar-x"
          title="暂无进行中的活动"
        />
      </section>

      <section aria-labelledby="latest-notices-heading">
        <div class="mb-5 flex items-center justify-between gap-4">
          <div class="flex items-center gap-3">
            <span
              class="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary dark:bg-white/10 dark:text-white"
            >
              <UIcon name="i-lucide-megaphone" class="size-[18px]" />
            </span>
            <h2
              id="latest-notices-heading"
              class="text-xl font-semibold tracking-tight text-highlighted sm:text-2xl"
            >
              最新公告
            </h2>
          </div>
          <UButton
            to="/notices"
            label="查看全部"
            color="neutral"
            variant="ghost"
            size="sm"
            trailing-icon="i-lucide-arrow-right"
          />
        </div>

        <div
          v-if="latestNotices.length"
          v-spotlight
          :class="['grid gap-4', noticeGridClass]"
        >
          <UPageCard
            v-for="notice in latestNotices"
            :key="notice.id"
            :to="`/notices/${notice.id}`"
            :title="notice.title"
            class="group h-full"
            :ui="{ footer: 'w-full' }"
          >
            <template #description>
              <p class="line-clamp-2 text-wrap text-sm leading-6 text-muted">
                {{ getNoticeExcerpt(notice.content) }}
              </p>
            </template>
            <template #footer>
              <div
                class="flex w-full items-center justify-between gap-3 text-xs text-muted"
              >
                <time
                  :datetime="String(notice.createdAt)"
                  class="inline-flex items-center gap-1.5 tabular-nums"
                >
                  <UIcon name="i-lucide-calendar-days" class="size-3.5" />
                  {{ formatDate(notice.createdAt) }}
                </time>
                <span
                  class="inline-flex items-center gap-1 font-medium text-primary dark:text-blue-300"
                >
                  阅读全文
                  <UIcon
                    name="i-lucide-arrow-right"
                    class="size-3.5 transition-transform duration-200 group-hover:translate-x-0.5"
                  />
                </span>
              </div>
            </template>
          </UPageCard>
        </div>
        <UEmpty
          v-else
          variant="naked"
          icon="i-lucide-inbox"
          title="暂无公告"
        />
      </section>
    </div>
  </UContainer>
</template>
