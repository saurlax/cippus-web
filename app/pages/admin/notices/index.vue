<script setup lang="ts">
const { data: notices, refresh: refreshNotices } = await useFetch(
  "/api/admin/notices",
);

const columns = [
  { accessorKey: "id", header: "#" },
  { accessorKey: "title", header: "标题" },
  { accessorKey: "category", header: "分类" },
  { accessorKey: "createdAt", header: "创建时间" },
  { accessorKey: "updatedAt", header: "更新时间" },
  { id: "actions", header: "操作" },
];
const deletingNoticeId = ref<number>();

async function deleteNotice(id: number) {
  if (deletingNoticeId.value) return;

  try {
    deletingNoticeId.value = id;
    await $fetch(`/api/admin/notices/${id}`, { method: "DELETE" });
    await refreshNotices();
  } finally {
    deletingNoticeId.value = undefined;
  }
}
</script>

<template>
  <UDashboardPanel>
    <template #header>
      <UDashboardNavbar title="公告管理">
        <template #right>
          <UButton to="/admin/notices/new" icon="i-lucide-plus" label="新建公告" />
        </template>
      </UDashboardNavbar>
    </template>

    <template #body>
      <UTable :data="notices" :columns>
        <template #title-cell="{ row }">
          <ULink
            :to="`/admin/notices/${row.original.id}`"
            class="font-medium text-highlighted hover:text-primary hover:underline"
          >
            {{ row.original.title }}
          </ULink>
        </template>
        <template #createdAt-cell="{ row }">
          {{ new Date(row.original.createdAt).toLocaleString() }}
        </template>
        <template #updatedAt-cell="{ row }">
          {{ new Date(row.original.updatedAt).toLocaleString() }}
        </template>
        <template #actions-cell="{ row }">
          <UButton
            :to="`/admin/notices/${row.original.id}`"
            icon="i-lucide-edit"
            color="neutral"
            variant="ghost"
            size="sm"
            aria-label="编辑公告"
          />
          <UButton
            icon="i-lucide-trash-2"
            color="error"
            variant="ghost"
            size="sm"
            :loading="deletingNoticeId === row.original.id"
            aria-label="删除公告"
            @click="deleteNotice(row.original.id)"
          />
        </template>
      </UTable>
    </template>
  </UDashboardPanel>
</template>
