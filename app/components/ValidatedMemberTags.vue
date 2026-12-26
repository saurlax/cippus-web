<script setup lang="ts">
const model = defineModel<string[]>({ default: () => [] });
const props = defineProps<{
  disabled?: boolean;
  placeholder?: string;
}>();
const toast = useToast();
const validating = ref(false);
let validationRequest = 0;

async function handleUpdate(value: string[] | null | undefined) {
  const next = Array.isArray(value) ? value : [];
  const current = Array.isArray(model.value) ? model.value : [];
  const currentSet = new Set(current);
  const added = next.filter((member) => !currentSet.has(member));

  if (!added.length) {
    model.value = next;
    return;
  }

  const request = ++validationRequest;
  validating.value = true;

  try {
    const checks = await Promise.all(
      added.map(async (username) => {
        const result = await $fetch<{ exists: boolean }>("/api/member-check", {
          query: { username },
        });
        return result.exists;
      }),
    );

    if (request !== validationRequest) {
      return;
    }

    if (checks.some((exists) => !exists)) {
      model.value = [...current];
      toast.add({ title: "不能添加尚未注册的成员", color: "error" });
      return;
    }

    model.value = next;
  } catch (error: any) {
    if (request !== validationRequest) {
      return;
    }

    model.value = [...current];
    toast.add({
      title: "成员校验失败",
      description: error?.data?.message || error?.message || "请稍后重试",
      color: "error",
    });
  } finally {
    if (request === validationRequest) {
      validating.value = false;
    }
  }
}
</script>

<template>
  <UInputTags
    :model-value="model"
    :disabled="disabled || validating"
    :placeholder="placeholder"
    @update:model-value="handleUpdate"
  >
    <template v-for="(_, name) in $slots" #[name]="slotProps">
      <slot :name="name" v-bind="slotProps" />
    </template>
  </UInputTags>
</template>
