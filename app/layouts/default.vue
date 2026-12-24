<script setup lang="ts">
const appConfig = useAppConfig();
const { loggedIn, user, clear } = useUserSession();

const navItems = computed(() => {
  const links = [
    {
      label: "公告",
      to: "/notices",
    },
    {
      label: "收录竞赛",
      to: "/contests",
    },
  ];
  if (user.value) {
    links.push({ label: "奖项审核", to: "/reviews" });
    links.push({ label: "积分申报", to: "/activities" });
  }
  links.push({ label: "Q&A", to: "/qa" });
  if (user.value?.admin) {
    links.push({
      label: "管理后台",
      to: "/admin/notices",
    });
  }
  return links;
});

const userItems = computed(() => {
  if (loggedIn.value) {
    return [
      {
        label: "个人资料",
        to: `/users/${user.value?.username}`,
        icon: "i-lucide-user-round",
      },
      { label: "退出登录", onSelect: clear, icon: "i-lucide-log-out" },
    ];
  } else {
    return [
      {
        label: "登录",
        to: "/login",
      },
    ];
  }
});

// 未读站内信数量：登录后才请求（接口需要会话）
const route = useRoute();
const { data: notificationData, refresh: refreshNotifications } = await useFetch<{
  notifications: unknown[];
  unreadCount: number;
}>("/api/notifications", {
  immediate: false,
  default: () => ({ notifications: [], unreadCount: 0 }),
});

if (loggedIn.value) {
  await refreshNotifications();
}

const unreadCount = computed(() => notificationData.value?.unreadCount || 0);

const avatarUrl = computed(() =>
  user.value?.avatar ? `/images/${user.value.avatar}` : undefined,
);

// 路由切换时刷新（在站内信页标记已读后返回，红点会同步更新）
watch(
  () => route.fullPath,
  () => {
    if (loggedIn.value) {
      refreshNotifications();
    }
  },
);

const headerUi = {
  title:
    "rounded-xl transition duration-200 ease-out hover:scale-[1.03] hover:drop-shadow-[0_4px_12px_rgba(192,132,252,0.5)] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary motion-reduce:transition-none",
  toggle:
    "rounded-full transition duration-200 ease-out hover:scale-105 hover:bg-[#c084fc]/15 hover:text-primary active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary dark:hover:text-blue-300 motion-reduce:transition-none",
};

const navUi = {
  link: [
    "rounded-full px-3 py-1.5 before:inset-0 before:rounded-full",
    "transition duration-200 ease-out before:transition-colors",
    "hover:-translate-y-0.5 hover:text-primary hover:before:bg-[#c084fc]/15",
    "hover:shadow-[0_6px_18px_-10px_rgba(192,132,252,0.75)]",
    "data-[active]:text-primary data-[active]:before:bg-[#c084fc]/15",
    "active:translate-y-0 active:scale-[0.97]",
    "dark:hover:text-blue-300 dark:data-[active]:text-blue-300",
    "motion-reduce:transition-none",
  ].join(" "),
  linkLabel: "transition-colors duration-200",
};
</script>

<template>
  <UHeader :ui="headerUi">
    <template #title>
      <Logo />
    </template>
    <UNavigationMenu :items="navItems" :ui="navUi" />
    <template #right>
      <div v-if="loggedIn" class="relative">
        <UButton
          to="/notifications"
          color="neutral"
          variant="ghost"
          icon="i-lucide-bell"
          aria-label="站内信"
          class="group/bell size-10 rounded-full p-0 transition duration-200 ease-out hover:scale-105 hover:bg-[#c084fc]/15 hover:text-primary hover:shadow-[0_6px_18px_-10px_rgba(192,132,252,0.75)] active:scale-95 dark:hover:text-blue-300 motion-reduce:transition-none"
          :ui="{
            leadingIcon:
              'size-5 transition-transform duration-200 ease-out group-hover/bell:scale-110 motion-reduce:transition-none',
          }"
        />
        <span
          v-if="unreadCount > 0"
          class="pointer-events-none absolute -top-0.5 -right-0.5 flex h-3 min-w-3 items-center justify-center rounded-full bg-error px-0.5 text-[8px] font-medium leading-none text-inverted tabular-nums"
        >
          {{ unreadCount > 99 ? "99+" : unreadCount }}
        </span>
      </div>
      <UDropdownMenu :items="userItems">
        <div
          class="-m-1 inline-flex cursor-pointer rounded-full p-1 transition duration-200 ease-out hover:scale-[1.04] hover:bg-[#c084fc]/10 hover:shadow-[0_0_0_3px_rgba(192,132,252,0.28),0_8px_20px_-12px_rgba(192,132,252,0.65)] active:scale-95 motion-reduce:transition-none"
        >
          <UAvatar
            v-if="loggedIn && (avatarUrl || user?.name)"
            class="cursor-pointer"
            :src="avatarUrl"
            :alt="user?.name || user?.username"
            :text="user?.name?.[0]"
          />
          <UAvatar v-else class="cursor-pointer" icon="i-lucide-user-round" />
        </div>
      </UDropdownMenu>
    </template>
    <template #body>
      <UNavigationMenu :items="navItems" orientation="vertical" :ui="navUi" />
    </template>
  </UHeader>
  <UMain>
    <slot />
  </UMain>
  <USeparator type="dashed" />
  <UFooter>
    <template #left>
      <p class="text-muted text-sm">
        Copyright © {{ new Date().getFullYear() }} {{ appConfig.title }}.
      </p>
    </template>
  </UFooter>
</template>
