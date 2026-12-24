<script setup lang="ts">
import IndexEntryList from "~/components/IndexEntryList.vue";

const { data: activities } = await useFetch("/api/activities");

const entries = computed(() =>
  (activities.value || []).map((activity: any) => ({
    id: activity.id,
    title: activity.name,
    description: activity.description || "",
    date: activity.startDate,
    to: `/activities/${activity.id}`,
  })),
);
</script>

<template>
  <UContainer>
    <UPageHeader title="申报列表" />
    <UPageBody>
      <IndexEntryList
        :items="entries"
        empty-title="暂无申报活动"
        empty-icon="i-lucide-calendar-x"
      />
    </UPageBody>
  </UContainer>
</template>
