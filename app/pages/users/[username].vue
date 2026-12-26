<script setup lang="ts">
import ValidatedMemberTags from "~/components/ValidatedMemberTags.vue";

import ProfileAchievementSection from "~/components/ProfileAchievementSection.vue";

const route = useRoute();
const { user: sessionUser, fetch: refreshSession } = useUserSession();
const toast = useToast();
const { t } = useI18n();

const username = computed(() => String(route.params.username || ""));
const isSelf = computed(() => sessionUser.value?.username === username.value);
const isAdminReviewView = computed(
  () => Boolean(sessionUser.value?.admin) && route.query.from === "admin",
);
const canViewAchievementDetails = computed(
  () => isSelf.value || isAdminReviewView.value,
);
const canEditRecords = computed(
  () =>
    !!sessionUser.value &&
    (sessionUser.value.username === username.value || sessionUser.value.admin),
);

const { data: user, refresh: refreshUser } = await useFetch(
  `/api/users/${username.value}`,
);
const { data: awards, refresh: refreshAwards } = await useFetch(
  `/api/users/${username.value}/awards`,
);
const { data: papers, refresh: refreshPapers } = await useFetch(
  `/api/users/${username.value}/papers`,
);
const { data: patents, refresh: refreshPatents } = await useFetch(
  `/api/users/${username.value}/patents`,
);
const { data: innovations, refresh: refreshInnovations } = await useFetch(
  `/api/users/${username.value}/innovations`,
);
const { data: contests } = await useFetch("/api/contests");

type AwardWithContest = NonNullable<typeof awards.value>[number];
type PaperRecord = NonNullable<typeof papers.value>[number];
type PatentRecord = NonNullable<typeof patents.value>[number];
type InnovationRecord = NonNullable<typeof innovations.value>[number];
type InnovationAchievementRecord = AwardWithContest | PaperRecord | PatentRecord;
type RecordKind = "paper" | "patent" | "innovation";
type UserSubmitStatus = "draft" | "pending";

if (!user.value) {
  throw createError({ statusCode: 404, statusMessage: "User not found" });
}

const openEdit = ref(false);
const openPassword = ref(false);
const openDisplay = ref(false);
const saving = ref(false);
const savingPassword = ref(false);
const savingDisplay = ref(false);
const form = reactive({
  name: "",
  bio: "",
  email: "",
  gender: "",
  college: "",
});
const passwordForm = reactive({
  newPassword: "",
  confirmPassword: "",
});
const displayForm = reactive({
  award: [] as number[],
  paper: [] as number[],
  patent: [] as number[],
  innovation: [] as number[],
});

const openAward = ref(false);
const savingAward = ref(false);
const selectedAward = ref<AwardWithContest>();
const awardForm = reactive({
  contestId: undefined as number | undefined,
  level: undefined as AwardLevel | undefined,
  type: undefined as AwardType | undefined,
  date: "",
  members: [] as string[],
  evidences: [] as string[],
});
const awardUploadFiles = ref<File[]>([]);
const awardMembersTags = ref<string[]>([]);

const openRecord = ref(false);
const savingRecord = ref(false);
const currentRecordKind = ref<RecordKind>("paper");
const selectedRecordId = ref<number>();
const selectedRecordStatus = ref<string>();
const recordForm = reactive({
  name: "",
  type: undefined as PaperType | PatentType | InnovationType | undefined,
  sourceType: undefined as InnovationAchievementType | undefined,
  sourceId: undefined as number | undefined,
  date: "",
  members: [] as string[],
  evidences: [] as string[],
});
const recordUploadFiles = ref<File[]>([]);
const recordMembersTags = ref<string[]>([]);

const genderItems = ref([
  { label: "男", value: "male" },
  { label: "女", value: "female" },
]);

const contestItems = computed(() =>
  (contests.value || []).map((contest: any) => ({
    label: contest.title,
    value: contest.id,
  })),
);
const awardLevelItems = awardLevelValues.map((value) => ({
  value,
  label: t(`awards.level.${value}`),
}));
const awardTypeItems = awardTypeValues.map((value) => ({
  value,
  label: t(`awards.type.${value}`),
}));
const paperTypeItems = paperTypeValues.map((value) => ({
  value,
  label: t(`papers.type.${value}`),
}));
const patentTypeItems = patentTypeValues.map((value) => ({
  value,
  label: t(`patents.type.${value}`),
}));
const innovationTypeItems = innovationTypeValues.map((value) => ({
  value,
  label: t(`innovations.type.${value}`),
}));
const innovationAchievementTypeItems = innovationAchievementTypeValues.map(
  (value) => ({
    value,
    label: t(`achievementTypes.${value}`),
  }),
);

const awardsList = computed(() => awards.value || []);
const papersList = computed(() => papers.value || []);
const patentsList = computed(() => patents.value || []);
const innovationsList = computed(() => innovations.value || []);
const approvedAwards = computed(() => awardsList.value.filter((item) => item.status === "approved"));
const approvedPapers = computed(() => papersList.value.filter((item) => item.status === "approved"));
const approvedPatents = computed(() => patentsList.value.filter((item) => item.status === "approved"));
const approvedInnovations = computed(() => innovationsList.value.filter((item) => item.status === "approved"));
// 仅后台审核入口（?from=admin）的管理员可看到全部已通过成果，其他视图严格跟随“展示设置”
const displayAchievementIds = computed(() => {
  const display = user.value?.displayAchievements || {};

  return {
    award: new Set(display.award || []),
    paper: new Set(display.paper || []),
    patent: new Set(display.patent || []),
    innovation: new Set(display.innovation || []),
  };
});
const visibleAwardsList = computed(() =>
  awardsList.value.filter(
    (item) =>
      item.status === "approved" &&
      (isAdminReviewView.value || displayAchievementIds.value.award.has(item.id)),
  ),
);
const visiblePapersList = computed(() =>
  papersList.value.filter(
    (item) =>
      item.status === "approved" &&
      (isAdminReviewView.value || displayAchievementIds.value.paper.has(item.id)),
  ),
);
const visiblePatentsList = computed(() =>
  patentsList.value.filter(
    (item) =>
      item.status === "approved" &&
      (isAdminReviewView.value || displayAchievementIds.value.patent.has(item.id)),
  ),
);
const visibleInnovationsList = computed(() =>
  innovationsList.value.filter(
    (item) =>
      item.status === "approved" &&
      (isAdminReviewView.value || displayAchievementIds.value.innovation.has(item.id)),
  ),
);

type AchievementDetailKind = "award" | "paper" | "patent" | "innovation";

const detailOpen = ref(false);
const detailKind = ref<AchievementDetailKind>("award");
const detailRecord = ref<any>();

function openAchievementDetail(kind: AchievementDetailKind, record: any) {
  if (!canViewAchievementDetails.value) {
    return;
  }

  detailKind.value = kind;
  detailRecord.value = record;
  detailOpen.value = true;
}

const detailModalTitle = computed(() => {
  switch (detailKind.value) {
    case "award":
      return "奖项详情";
    case "paper":
      return "论文详情";
    case "patent":
      return "专利详情";
    case "innovation":
      return "大创详情";
  }
});

const detailHeading = computed(() => {
  const record = detailRecord.value;
  if (!record) {
    return "";
  }

  if (detailKind.value === "award") {
    return record.contest?.title || "未知比赛";
  }

  return record.name || "未命名成果";
});

const detailTypeText = computed(() => {
  const record = detailRecord.value;
  if (!record) {
    return "";
  }

  switch (detailKind.value) {
    case "award":
      return t(`awards.type.${record.type}`);
    case "paper":
      return t(`papers.type.${record.type}`);
    case "patent":
      return t(`patents.type.${record.type}`);
    case "innovation":
      return t(`innovations.type.${record.type}`);
  }
});

const detailDateLabel = computed(() =>
  detailKind.value === "award" ? "获奖时间" : "时间",
);
const detailDateText = computed(
  () => normalizeDateText(detailRecord.value?.date) || "—",
);
const detailCertificateDateText = computed(
  () => normalizeDateText(detailRecord.value?.certificateDate) || "—",
);
const detailInnovationSourceText = computed(() => {
  const record = detailRecord.value;
  if (detailKind.value !== "innovation" || !record) {
    return "";
  }

  return getInnovationSourceText(record.sourceType, record.sourceId) || "—";
});
const detailMembers = computed<string[]>(() => {
  const members = detailRecord.value?.members;
  if (!Array.isArray(members)) {
    return [];
  }

  return members
    .map((member) => String(member ?? "").trim())
    .filter((member) => member.length > 0);
});

type DisplayKind = keyof typeof displayForm;

const claimedInnovationSourceKeys = computed(() => {
  const claimed = new Set<string>();

  for (const innovation of innovationsList.value) {
    if (
      innovation.status === "rejected" ||
      innovation.id === selectedRecordId.value ||
      !(innovation as any).sourceType ||
      !(innovation as any).sourceId
    ) {
      continue;
    }

    claimed.add(
      `${String((innovation as any).sourceType)}:${Number((innovation as any).sourceId)}`,
    );
  }

  return claimed;
});

const currentRecordTypeItems = computed(() => {
  switch (currentRecordKind.value) {
    case "paper":
      return paperTypeItems;
    case "patent":
      return patentTypeItems;
    case "innovation":
      return innovationTypeItems;
  }
});
const currentRecordSectionTitle = computed(() => {
  switch (currentRecordKind.value) {
    case "paper":
      return "论文";
    case "patent":
      return "专利";
    case "innovation":
      return "大创";
  }
});
const currentRecordModalTitle = computed(
  () =>
    `${selectedRecordId.value ? "编辑" : "添加"}${currentRecordSectionTitle.value}`,
);
const currentInnovationSourceItems = computed(() => {
  if (currentRecordKind.value !== "innovation" || !recordForm.sourceType) {
    return [];
  }

  const buildItems = (kind: InnovationAchievementType, list: InnovationAchievementRecord[]) =>
    list
      .filter((item) => item.status !== "rejected")
      .filter(
        (item) =>
          !claimedInnovationSourceKeys.value.has(`${kind}:${item.id}`) ||
          (recordForm.sourceType === kind && recordForm.sourceId === item.id),
      )
      .map((item) => ({
        value: item.id,
        label: getInnovationAchievementText(kind, item),
      }));

  switch (recordForm.sourceType) {
    case "award":
      return buildItems("award", awardsList.value);
    case "paper":
      return buildItems("paper", papersList.value);
    case "patent":
      return buildItems("patent", patentsList.value);
    default:
      return [];
  }
});

const genderIcon = computed(() => {
  const value = (user.value?.gender || "").toLowerCase();

  if (value === "male") {
    return { name: "i-lucide-mars", class: "text-sky-500" };
  }

  if (value === "female") {
    return { name: "i-lucide-venus", class: "text-pink-500" };
  }

  return { name: "i-lucide-venus-and-mars", class: "text-muted" };
});

function normalizeDateText(value: unknown) {
  if (!value) {
    return "";
  }

  if (typeof value === "string") {
    return value.slice(0, 10);
  }

  if (value instanceof Date) {
    return value.toISOString().slice(0, 10);
  }

  return "";
}

function getEvidenceCount(record: any) {
  return typeof record?.evidenceCount === "number"
    ? record.evidenceCount
    : (record?.evidences || []).length;
}

function getMemberCount(record: any) {
  return typeof record?.memberCount === "number"
    ? record.memberCount
    : (record?.members || []).length;
}

type ProfileAchievementBreakdown = {
  label: string;
  count: number;
};

function countProfileBreakdown(
  values: Array<string | null | undefined>,
  order: readonly string[],
  labelFor: (value: string) => string,
): ProfileAchievementBreakdown[] {
  const counts = new Map<string, number>();
  for (const value of values) {
    if (value) {
      counts.set(value, (counts.get(value) || 0) + 1);
    }
  }

  const orderedValues = [
    ...order.filter((value) => counts.has(value)),
    ...Array.from(counts.keys()).filter((value) => !order.includes(value)),
  ];
  return orderedValues.map((value) => ({
    label: labelFor(value),
    count: counts.get(value)!,
  }));
}

const profileAwardItems = computed(() =>
  visibleAwardsList.value.map((award) => ({
    id: award.id,
    title: award.contest?.title || "未知比赛",
    date: normalizeDateText(award.date),
    raw: award,
  })),
);

const profilePaperItems = computed(() =>
  visiblePapersList.value.map((paper) => ({
    id: paper.id,
    title: paper.name,
    date: normalizeDateText(paper.date),
    raw: paper,
  })),
);

const profilePatentItems = computed(() =>
  visiblePatentsList.value.map((patent) => ({
    id: patent.id,
    title: patent.name,
    date: normalizeDateText(patent.date),
    raw: patent,
  })),
);

const profileInnovationItems = computed(() =>
  visibleInnovationsList.value.map((innovation) => ({
    id: innovation.id,
    title: innovation.name,
    date: normalizeDateText(innovation.date),
    raw: innovation,
  })),
);

const profileAwardBreakdown = computed(() =>
  countProfileBreakdown(
    visibleAwardsList.value.map((award) => award.level),
    awardLevelValues,
    (value) => t(`awards.level.${value}`),
  ),
);

const profilePaperBreakdown = computed(() =>
  countProfileBreakdown(
    visiblePapersList.value.map((paper) => paper.type),
    paperTypeValues,
    (value) => t(`papers.type.${value}`),
  ),
);

const profilePatentBreakdown = computed(() =>
  countProfileBreakdown(
    visiblePatentsList.value.map((patent) => patent.type),
    patentTypeValues,
    (value) => t(`patents.type.${value}`),
  ),
);

const profileInnovationBreakdown = computed(() =>
  countProfileBreakdown(
    visibleInnovationsList.value.map((innovation) => innovation.type),
    innovationTypeValues,
    (value) => t(`innovations.type.${value}`),
  ),
);

async function uploadEvidences(files: File[]) {
  if (!files.length) {
    return [] as string[];
  }

  const uploaded: string[] = [];
  for (const file of files) {
    const formData = new FormData();
    formData.append("username", username.value);
    formData.append("file", file);

    const result = await $fetch<{ pathname: string }>("/api/blob/upload", {
      method: "post",
      body: formData,
    });
    uploaded.push(result.pathname);
  }

  return uploaded;
}

function removeEvidence(list: string[], index: number) {
  list.splice(index, 1);
}

function getRecordTypeLabel(kind: RecordKind, value: string) {
  switch (kind) {
    case "paper":
      return t(`papers.type.${value}`);
    case "patent":
      return t(`patents.type.${value}`);
    case "innovation":
      return t(`innovations.type.${value}`);
  }
}

function getInnovationAchievementText(
  kind: InnovationAchievementType,
  item: InnovationAchievementRecord,
) {
  if (kind === "award") {
    return `${(item as AwardWithContest).contest?.title || "未知比赛"} / ${t(
      `awards.level.${(item as AwardWithContest).level}`,
    )} / ${t(`awards.type.${(item as AwardWithContest).type}`)}`;
  }

  if (kind === "paper") {
    return `${(item as PaperRecord).name} / ${t(`papers.type.${(item as PaperRecord).type}`)}`;
  }

  return `${(item as PatentRecord).name} / ${t(`patents.type.${(item as PatentRecord).type}`)}`;
}

function getInnovationSourceText(sourceType: unknown, sourceId: unknown) {
  const normalizedType = String(sourceType || "") as InnovationAchievementType;
  const normalizedId = Number(sourceId || 0);

  if (!normalizedType || !normalizedId) {
    return "";
  }

  const listMap: Record<InnovationAchievementType, InnovationAchievementRecord[]> = {
    award: awardsList.value,
    paper: papersList.value,
    patent: patentsList.value,
  };
  const target = listMap[normalizedType].find((item) => item.id === normalizedId);
  return target ? getInnovationAchievementText(normalizedType, target) : "";
}

function isInnovationSource(sourceType: InnovationAchievementType, sourceId: number) {
  return innovationsList.value.some(
    (innovation) =>
      innovation.status !== "rejected" &&
      String((innovation as any).sourceType || "") === sourceType &&
      Number((innovation as any).sourceId || 0) === sourceId,
  );
}

function normalizeMembersList(value: string[] | undefined) {
  return Array.from(
    new Set(
      (value || [])
        .map((item) => item.trim())
        .filter((item) => item.length > 0),
    ),
  );
}

function containsSelfMember(members: string[]) {
  const currentUsername = username.value.trim().toLowerCase();
  if (!currentUsername) {
    return false;
  }

  return members.some((member) => member.trim().toLowerCase() === currentUsername);
}

function defaultMembers() {
  return username.value ? [username.value] : [];
}

function canEditOwnedRecord(ownerUserId: number | undefined) {
  if (!canEditRecords.value) {
    return false;
  }

  const ownerId = Number(ownerUserId || 0);
  const currentProfileId = Number(user.value?.id || 0);
  return ownerId > 0 && ownerId === currentProfileId;
}

function startEdit() {
  if (!user.value) {
    return;
  }

  form.name = user.value.name || "";
  form.bio = user.value.bio || "";
  form.email = user.value.email || "";
  form.gender = user.value.gender || "male";
  form.college = user.value.college || "";
  openEdit.value = true;
}

function startPasswordChange() {
  if (!isSelf.value) {
    return;
  }

  passwordForm.newPassword = "";
  passwordForm.confirmPassword = "";
  openPassword.value = true;
}

async function savePassword() {
  if (savingPassword.value) {
    return;
  }

  const newPassword = passwordForm.newPassword.trim();
  if (!newPassword) {
    toast.add({ title: "请输入新密码", color: "warning" });
    return;
  }
  if (newPassword !== passwordForm.confirmPassword.trim()) {
    toast.add({ title: "两次输入的密码不一致", color: "warning" });
    return;
  }

  try {
    savingPassword.value = true;
    await $fetch("/api/user/password", {
      method: "PUT",
      body: { newPassword },
    });
    openPassword.value = false;
    passwordForm.newPassword = "";
    passwordForm.confirmPassword = "";
    toast.add({
      title: "密码已修改",
      color: "success",
      icon: "i-lucide-check",
    });
  } catch (e: any) {
    toast.add({
      title: "修改密码失败",
      description: e?.data?.message || e?.message,
      color: "error",
      icon: "i-lucide-circle-alert",
    });
  } finally {
    savingPassword.value = false;
  }
}

function syncDisplayForm() {
  const displayAchievements = (user.value?.displayAchievements || {}) as Record<string, number[]>;
  const displayableIds: Record<DisplayKind, Set<number>> = {
    award: new Set(approvedAwards.value.map((item) => item.id)),
    paper: new Set(approvedPapers.value.map((item) => item.id)),
    patent: new Set(approvedPatents.value.map((item) => item.id)),
    innovation: new Set(approvedInnovations.value.map((item) => item.id)),
  };

  // 记录被删除或审核回退后，历史勾选会失效，这里不再回填，保存时即被清理
  for (const kind of Object.keys(displayForm) as DisplayKind[]) {
    displayForm[kind] = (displayAchievements[kind] || []).filter((id) =>
      displayableIds[kind].has(id),
    );
  }
}

function startDisplay() {
  syncDisplayForm();
  openDisplay.value = true;
}

function toggleDisplay(kind: keyof typeof displayForm, id: number, checked: boolean) {
  const values = new Set(displayForm[kind]);
  if (checked) {
    values.add(id);
  } else {
    values.delete(id);
  }
  displayForm[kind] = [...values];
}

function startAddAward() {
  selectedAward.value = undefined;
  awardForm.contestId = undefined;
  awardForm.level = undefined;
  awardForm.type = undefined;
  awardForm.date = "";
  awardForm.members = defaultMembers();
  awardMembersTags.value = [...awardForm.members];
  awardForm.evidences = [];
  awardUploadFiles.value = [];
  openAward.value = true;
}

function startEditAward(award: AwardWithContest) {
  if (!canEditOwnedRecord(Number((award as any).userId))) {
    return;
  }

  selectedAward.value = award;
  awardForm.contestId = award.contestId;
  awardForm.level = award.level as AwardLevel;
  awardForm.type = award.type as AwardType;
  awardForm.date = normalizeDateText(award.date);
  awardForm.members =
    Array.isArray((award as any).members) && (award as any).members.length
      ? [...((award as any).members as string[])]
      : defaultMembers();
  awardMembersTags.value = [...awardForm.members];
  awardForm.evidences = [...(award.evidences || [])];
  awardUploadFiles.value = [];
  openAward.value = true;
}

function startRecord(
  kind: RecordKind,
  item?: PaperRecord | PatentRecord | InnovationRecord,
) {
  if (item && !canEditOwnedRecord(Number((item as any).userId))) {
    return;
  }

  currentRecordKind.value = kind;
  selectedRecordId.value = item?.id;
  selectedRecordStatus.value = item?.status;
  recordForm.name = item?.name || "";
  recordForm.type = (item?.type || undefined) as
    | PaperType
    | PatentType
    | InnovationType
    | undefined;
  recordForm.sourceType = (item as any)?.sourceType || undefined;
  recordForm.sourceId = Number((item as any)?.sourceId || 0) || undefined;
  recordForm.date = normalizeDateText(item?.date);
  recordForm.members = item
    ? Array.isArray((item as any).members) && (item as any).members.length
      ? [...((item as any).members as string[])]
      : defaultMembers()
    : defaultMembers();
  recordMembersTags.value = [...recordForm.members];
  recordForm.evidences = [...((item?.evidences as string[] | undefined) || [])];
  recordUploadFiles.value = [];
  openRecord.value = true;
}

async function saveProfile() {
  if (!user.value || saving.value) {
    return;
  }

  try {
    saving.value = true;
    await $fetch(`/api/users`, {
      method: "PUT",
      body: {
        ...(nameLocked.value ? {} : { name: form.name }),
        bio: form.bio,
        email: form.email,
        gender: form.gender,
        college: form.college,
      },
    });

    await refreshSession();
    await refreshUser();
    openEdit.value = false;
    toast.add({
      title: "资料已更新",
      color: "success",
      icon: "i-lucide-check",
    });
  } catch (e: any) {
    toast.add({
      title: "更新失败",
      description: e?.data?.message || e?.message,
      color: "error",
      icon: "i-lucide-circle-alert",
    });
  } finally {
    saving.value = false;
  }
}

async function saveDisplay() {
  if (savingDisplay.value) {
    return;
  }

  try {
    savingDisplay.value = true;
    await $fetch("/api/users", {
      method: "PUT",
      body: {
        displayAchievements: {
          award: displayForm.award,
          paper: displayForm.paper,
          patent: displayForm.patent,
          innovation: displayForm.innovation,
        },
      },
    });
    await refreshUser();
    openDisplay.value = false;
    toast.add({
      title: "展示设置已保存",
      color: "success",
      icon: "i-lucide-check",
    });
  } catch (e: any) {
    toast.add({
      title: "保存失败",
      description: e?.data?.message || e?.message,
      color: "error",
      icon: "i-lucide-circle-alert",
    });
  } finally {
    savingDisplay.value = false;
  }
}

const AVATAR_MAX_SIZE = 4 * 1024 * 1024;
const avatarInput = ref<HTMLInputElement>();
const uploadingAvatar = ref(false);

const avatarUrl = computed(() =>
  user.value?.avatar ? `/images/${user.value.avatar}` : undefined,
);

// 统一认证账号的姓名由学校提供，用户端只读
const nameLocked = computed(() => user.value?.authProvider === "cas");

function pickAvatar() {
  if (!isSelf.value || uploadingAvatar.value) {
    return;
  }

  avatarInput.value?.click();
}

async function onAvatarSelected(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = "";

  if (!file || !isSelf.value || uploadingAvatar.value) {
    return;
  }

  if (!file.type.startsWith("image/")) {
    toast.add({ title: "请选择图片文件", color: "warning" });
    return;
  }

  if (file.size > AVATAR_MAX_SIZE) {
    toast.add({ title: "头像不能超过 4MB", color: "warning" });
    return;
  }

  try {
    uploadingAvatar.value = true;
    const formData = new FormData();
    formData.append("username", username.value);
    formData.append("purpose", "avatar");
    formData.append("file", file);

    const uploaded = await $fetch<{ pathname: string }>("/api/blob/upload", {
      method: "post",
      body: formData,
    });

    await $fetch("/api/users", {
      method: "PUT",
      body: { avatar: uploaded.pathname },
    });

    // 会话里也带着头像，刷新后导航栏才会同步
    await refreshSession();
    await refreshUser();
    toast.add({
      title: "头像已更新",
      color: "success",
      icon: "i-lucide-check",
    });
  } catch (e: any) {
    toast.add({
      title: "头像更新失败",
      description: e?.data?.message || e?.message,
      color: "error",
      icon: "i-lucide-circle-alert",
    });
  } finally {
    uploadingAvatar.value = false;
  }
}

async function saveAward(status: UserSubmitStatus) {
  if (savingAward.value) {
    return;
  }
  if (!awardForm.contestId) {
    toast.add({ title: "请选择比赛", color: "warning" });
    return;
  }
  if (!awardForm.level) {
    toast.add({ title: "请选择奖项级别", color: "warning" });
    return;
  }
  if (!awardForm.type) {
    toast.add({ title: "请选择奖项类型", color: "warning" });
    return;
  }
  if (!awardForm.date) {
    toast.add({ title: "请选择获奖时间", color: "warning" });
    return;
  }

  awardForm.members = normalizeMembersList(awardMembersTags.value);
  if (!awardForm.members.length) {
    toast.add({ title: "请至少填写一个成员用户名", color: "warning" });
    return;
  }
  if (!containsSelfMember(awardForm.members)) {
    toast.add({ title: "成员排序必须包含自己，不能代申请", color: "warning" });
    return;
  }

  try {
    savingAward.value = true;
    const uploadedEvidences = await uploadEvidences(awardUploadFiles.value);
    const evidences = [...awardForm.evidences, ...uploadedEvidences];

    if (selectedAward.value) {
      await $fetch(
        `/api/users/${username.value}/awards/${selectedAward.value.id}`,
        {
          method: "put",
          body: {
            contestId: awardForm.contestId,
            level: awardForm.level,
            type: awardForm.type,
            date: awardForm.date,
            members: awardForm.members,
            evidences,
            status,
          },
        },
      );
      toast.add({
        title: "奖项已更新并提交审核",
        color: "success",
        icon: "i-lucide-check",
      });
    } else {
      await $fetch(`/api/users/${username.value}/awards`, {
        method: "post",
        body: {
          contestId: awardForm.contestId,
          level: awardForm.level,
          type: awardForm.type,
          date: awardForm.date,
          members: awardForm.members,
          evidences,
          status,
        },
      });
      toast.add({
        title: status === "pending" ? "奖项已提交审核" : "奖项草稿已保存",
        color: "success",
        icon: "i-lucide-check",
      });
    }

    await refreshAwards();
    awardUploadFiles.value = [];
    openAward.value = false;
  } catch (e: any) {
    toast.add({
      title: selectedAward.value ? "更新失败" : "添加失败",
      description: e?.data?.message || e?.message,
      color: "error",
      icon: "i-lucide-circle-alert",
    });
  } finally {
    savingAward.value = false;
  }
}

function getRecordPath(kind: RecordKind) {
  switch (kind) {
    case "paper":
      return "papers";
    case "patent":
      return "patents";
    case "innovation":
      return "innovations";
  }
}

async function refreshRecordList(kind: RecordKind) {
  switch (kind) {
    case "paper":
      await refreshPapers();
      return;
    case "patent":
      await refreshPatents();
      return;
    case "innovation":
      await refreshInnovations();
      return;
  }
}

async function saveRecord() {
  if (savingRecord.value) {
    return;
  }
  if (!recordForm.name.trim()) {
    toast.add({ title: "请输入名称", color: "warning" });
    return;
  }
  if (!recordForm.type) {
    toast.add({ title: "请选择类型", color: "warning" });
    return;
  }
  if (!recordForm.date) {
    toast.add({ title: "请选择时间", color: "warning" });
    return;
  }
  if (currentRecordKind.value === "innovation" && !recordForm.sourceType) {
    toast.add({ title: "请选择成果类型", color: "warning" });
    return;
  }
  if (currentRecordKind.value === "innovation" && !recordForm.sourceId) {
    toast.add({ title: "请选择具体成果", color: "warning" });
    return;
  }

  recordForm.members = normalizeMembersList(recordMembersTags.value);
  if (!recordForm.members.length) {
    toast.add({ title: "请至少填写一个成员用户名", color: "warning" });
    return;
  }
  if (!containsSelfMember(recordForm.members)) {
    toast.add({ title: "成员排序必须包含自己，不能代申请", color: "warning" });
    return;
  }

  const path = getRecordPath(currentRecordKind.value);

  try {
    savingRecord.value = true;
    const uploadedEvidences = await uploadEvidences(recordUploadFiles.value);
    const evidences = [...recordForm.evidences, ...uploadedEvidences];

    if (selectedRecordId.value) {
      await $fetch(
        `/api/users/${username.value}/${path}/${selectedRecordId.value}`,
        {
          method: "put",
          body: {
            name: recordForm.name,
            type: recordForm.type,
            sourceType: recordForm.sourceType,
            sourceId: recordForm.sourceId,
            date: recordForm.date,
            members: recordForm.members,
            evidences,
            status: "pending",
          },
        },
      );
      toast.add({
        title: `${currentRecordSectionTitle.value}已更新并提交审核`,
        color: "success",
        icon: "i-lucide-check",
      });
    } else {
      await $fetch(`/api/users/${username.value}/${path}`, {
        method: "post",
        body: {
          name: recordForm.name,
          type: recordForm.type,
          sourceType: recordForm.sourceType,
          sourceId: recordForm.sourceId,
          date: recordForm.date,
          members: recordForm.members,
          evidences,
          status: "pending",
        },
      });
      toast.add({
        title: `${currentRecordSectionTitle.value}已提交审核`,
        color: "success",
        icon: "i-lucide-check",
      });
    }

    await refreshRecordList(currentRecordKind.value);
    recordUploadFiles.value = [];
    openRecord.value = false;
  } catch (e: any) {
    toast.add({
      title: selectedRecordId.value ? "更新失败" : "添加失败",
      description: e?.data?.message || e?.message,
      color: "error",
      icon: "i-lucide-circle-alert",
    });
  } finally {
    savingRecord.value = false;
  }
}

async function saveRecordDraft() {
  if (savingRecord.value) {
    return;
  }
  if (!recordForm.name.trim()) {
    toast.add({ title: "请输入名称", color: "warning" });
    return;
  }
  if (!recordForm.type) {
    toast.add({ title: "请选择类型", color: "warning" });
    return;
  }
  if (!recordForm.date) {
    toast.add({ title: "请选择时间", color: "warning" });
    return;
  }
  if (currentRecordKind.value === "innovation" && !recordForm.sourceType) {
    toast.add({ title: "请选择成果类型", color: "warning" });
    return;
  }
  if (currentRecordKind.value === "innovation" && !recordForm.sourceId) {
    toast.add({ title: "请选择具体成果", color: "warning" });
    return;
  }

  recordForm.members = normalizeMembersList(recordMembersTags.value);
  if (!recordForm.members.length) {
    toast.add({ title: "请至少填写一个成员用户名", color: "warning" });
    return;
  }
  if (!containsSelfMember(recordForm.members)) {
    toast.add({ title: "成员排序必须包含自己，不能代申请", color: "warning" });
    return;
  }

  const path = getRecordPath(currentRecordKind.value);

  try {
    savingRecord.value = true;
    const uploadedEvidences = await uploadEvidences(recordUploadFiles.value);
    const evidences = [...recordForm.evidences, ...uploadedEvidences];

    await $fetch(`/api/users/${username.value}/${path}`, {
      method: "post",
      body: {
        name: recordForm.name,
        type: recordForm.type,
        sourceType: recordForm.sourceType,
        sourceId: recordForm.sourceId,
        date: recordForm.date,
        members: recordForm.members,
        evidences,
        status: "draft",
      },
    });

    toast.add({
      title: `${currentRecordSectionTitle.value}草稿已保存`,
      color: "success",
      icon: "i-lucide-check",
    });

    await refreshRecordList(currentRecordKind.value);
    recordUploadFiles.value = [];
    openRecord.value = false;
  } catch (e: any) {
    toast.add({
      title: "保存失败",
      description: e?.data?.message || e?.message,
      color: "error",
      icon: "i-lucide-circle-alert",
    });
  } finally {
    savingRecord.value = false;
  }
}
</script>

<template>
  <UContainer v-if="user">
    <UPageHeader headline="用户" :description="user.college || ''">
      <template #title>
        <div class="flex items-center gap-3">
          <div class="relative flex shrink-0">
            <UAvatar
              :src="avatarUrl"
              :alt="user.name || user.username"
              size="3xl"
            />
            <button
              v-if="isSelf"
              type="button"
              class="absolute inset-0 flex cursor-pointer items-center justify-center rounded-full bg-black/50 text-white opacity-0 transition-opacity hover:opacity-100 focus-visible:opacity-100 disabled:cursor-wait"
              :aria-label="uploadingAvatar ? '头像上传中' : '上传头像'"
              :disabled="uploadingAvatar"
              @click="pickAvatar"
            >
              <UIcon
                :name="uploadingAvatar ? 'i-lucide-loader-circle' : 'i-lucide-camera'"
                :class="['size-5', uploadingAvatar ? 'animate-spin' : '']"
              />
            </button>
          </div>
          <div class="flex items-center gap-2">
            <span>{{ user.name || user.username }}</span>
            <UIcon :name="genderIcon.name" :class="genderIcon.class" />
          </div>
        </div>
      </template>

      <template #links>
        <UButton
          v-if="isSelf"
          variant="outline"
          icon="i-lucide-eye"
          label="展示设置"
          @click="startDisplay"
        />
        <UButton
          v-if="isSelf"
          variant="outline"
          icon="i-lucide-pencil"
          label="编辑资料"
          @click="startEdit"
        />
      </template>
    </UPageHeader>

    <input
      ref="avatarInput"
      type="file"
      accept="image/*"
      class="hidden"
      @change="onAvatarSelected"
    />

    <UPage>
      <UPageBody>
        <UPageCard title="个人简介">
          <UEmpty
            v-if="!isSelf && !user.bio"
            variant="naked"
            title="暂无简介"
          />
          <MDC v-else :value="user.bio || '尚无简介'" />
        </UPageCard>

        <section class="space-y-4">
          <h2
            class="text-2xl font-medium tracking-tight text-highlighted sm:text-3xl"
          >
            荣誉面板
          </h2>

          <div class="grid gap-4 sm:gap-5 lg:grid-cols-2">
            <ProfileAchievementSection
              title="奖项"
              icon="i-lucide-trophy"
              :items="profileAwardItems"
              breakdown-label="获奖级别"
              :breakdown="profileAwardBreakdown"
              :interactive="canViewAchievementDetails"
              empty-title="暂无奖项"
              @select="openAchievementDetail('award', $event.raw)"
            >
              <template #meta="{ item }">
                <span v-if="item.level">
                  {{ t(`awards.level.${item.level}`) }}
                </span>
                <span v-if="item.type">
                  {{ t(`awards.type.${item.type}`) }}
                </span>
                <span v-if="getEvidenceCount(item)">
                  附件 {{ getEvidenceCount(item) }}
                </span>
                <span>成员 {{ getMemberCount(item) }}</span>
                <span
                  v-if="isInnovationSource('award', item.id)"
                  class="font-medium text-primary dark:text-blue-300"
                >
                  大创成果
                </span>
              </template>
            </ProfileAchievementSection>

            <ProfileAchievementSection
              title="论文"
              icon="i-lucide-file-text"
              :items="profilePaperItems"
              breakdown-label="论文类型"
              :breakdown="profilePaperBreakdown"
              :interactive="canViewAchievementDetails"
              empty-title="暂无论文"
              @select="openAchievementDetail('paper', $event.raw)"
            >
              <template #meta="{ item }">
                <span>{{ t(`papers.type.${item.type}`) }}</span>
                <span v-if="getEvidenceCount(item)">
                  附件 {{ getEvidenceCount(item) }}
                </span>
                <span>成员 {{ getMemberCount(item) }}</span>
                <span
                  v-if="isInnovationSource('paper', item.id)"
                  class="font-medium text-primary dark:text-blue-300"
                >
                  大创成果
                </span>
              </template>
            </ProfileAchievementSection>

            <ProfileAchievementSection
              title="专利"
              icon="i-lucide-lightbulb"
              :items="profilePatentItems"
              breakdown-label="专利类型"
              :breakdown="profilePatentBreakdown"
              :interactive="canViewAchievementDetails"
              empty-title="暂无专利"
              @select="openAchievementDetail('patent', $event.raw)"
            >
              <template #meta="{ item }">
                <span>{{ t(`patents.type.${item.type}`) }}</span>
                <span v-if="getEvidenceCount(item)">
                  附件 {{ getEvidenceCount(item) }}
                </span>
                <span>成员 {{ getMemberCount(item) }}</span>
                <span
                  v-if="isInnovationSource('patent', item.id)"
                  class="font-medium text-primary dark:text-blue-300"
                >
                  大创成果
                </span>
              </template>
            </ProfileAchievementSection>

            <ProfileAchievementSection
              title="大创"
              icon="i-lucide-rocket"
              :items="profileInnovationItems"
              breakdown-label="大创等级"
              :breakdown="profileInnovationBreakdown"
              :interactive="canViewAchievementDetails"
              empty-title="暂无大创"
              @select="openAchievementDetail('innovation', $event.raw)"
            >
              <template #meta="{ item }">
                <span>{{ t(`innovations.type.${item.type}`) }}</span>
                <span v-if="item.sourceType && item.sourceId">
                  {{ getInnovationSourceText(item.sourceType, item.sourceId) }}
                </span>
                <span v-if="getEvidenceCount(item)">
                  附件 {{ getEvidenceCount(item) }}
                </span>
                <span>成员 {{ getMemberCount(item) }}</span>
              </template>
            </ProfileAchievementSection>
          </div>
        </section>
      </UPageBody>
    </UPage>

    <UModal v-model:open="openEdit" title="编辑资料">
      <template #body>
        <UForm class="space-y-4" @submit.prevent="saveProfile">
          <UFormField
            label="真实姓名"
            name="name"
            :description="nameLocked ? '由学校统一身份认证提供，不能修改' : undefined"
          >
            <UInput v-model="form.name" class="w-full" :disabled="nameLocked" />
          </UFormField>
          <UFormField label="简介" name="bio">
            <UTextarea v-model="form.bio" class="w-full" :rows="4" />
          </UFormField>
          <UFormField label="邮箱" name="email">
            <UInput v-model="form.email" class="w-full" type="email" />
          </UFormField>
          <UFormField label="性别" name="gender">
            <USelect
              v-model="form.gender"
              :items="genderItems"
              class="w-full"
              placeholder="请选择性别"
            />
          </UFormField>
          <UFormField label="学院" name="college">
            <UInput v-model="form.college" class="w-full" />
          </UFormField>
        </UForm>
      </template>

      <template #footer>
        <div class="flex w-full items-center justify-between gap-2">
          <UButton
            color="neutral"
            variant="outline"
            icon="i-lucide-key-round"
            label="修改密码"
            @click="openEdit = false; startPasswordChange()"
          />
          <div class="flex items-center gap-2">
            <UButton
              color="neutral"
              variant="ghost"
              label="取消"
              @click="() => { openEdit = false }"
            />
            <UButton :loading="saving" label="保存" @click="saveProfile" />
          </div>
        </div>
      </template>
    </UModal>

    <UModal v-model:open="openPassword" title="修改密码">
      <template #body>
        <UForm class="space-y-4" @submit.prevent="savePassword">
          <UFormField label="新密码" name="newPassword" required>
            <UInput
              v-model="passwordForm.newPassword"
              class="w-full"
              type="password"
              autocomplete="new-password"
            />
          </UFormField>
          <UFormField label="确认新密码" name="confirmPassword" required>
            <UInput
              v-model="passwordForm.confirmPassword"
              class="w-full"
              type="password"
              autocomplete="new-password"
            />
          </UFormField>
        </UForm>
      </template>

      <template #footer>
        <div class="flex w-full justify-end gap-2">
          <UButton
            color="neutral"
            variant="ghost"
            label="取消"
            @click="() => { openPassword = false }"
          />
          <UButton
            :loading="savingPassword"
            label="确认修改"
            @click="savePassword"
          />
        </div>
      </template>
    </UModal>

    <UModal v-model:open="openDisplay" title="展示设置">
      <template #body>
        <div class="space-y-6">
          <UAlert
            color="neutral"
            variant="subtle"
            title="只展示已审核通过的成就"
            description="只有已通过审核的成果可以勾选；被勾选的内容会出现在公开资料卡片中，其他人可以通过搜索用户名访问。本人看到的内容与访客一致，记录被删除或审核回退后失效的勾选会在下次保存时自动清理。"
          />

          <section class="space-y-3">
            <h3 class="text-sm font-medium">奖项</h3>
            <UCheckbox
              v-for="award in approvedAwards"
              :key="award.id"
              :model-value="displayForm.award.includes(award.id)"
              :label="award.contest?.title || '未知比赛'"
              @update:model-value="(checked) => toggleDisplay('award', award.id, Boolean(checked))"
            />
            <UEmpty v-if="!approvedAwards.length" variant="naked" title="暂无已通过奖项" />
          </section>

          <section class="space-y-3">
            <h3 class="text-sm font-medium">论文</h3>
            <UCheckbox
              v-for="paper in approvedPapers"
              :key="paper.id"
              :model-value="displayForm.paper.includes(paper.id)"
              :label="paper.name"
              @update:model-value="(checked) => toggleDisplay('paper', paper.id, Boolean(checked))"
            />
            <UEmpty v-if="!approvedPapers.length" variant="naked" title="暂无已通过论文" />
          </section>

          <section class="space-y-3">
            <h3 class="text-sm font-medium">专利</h3>
            <UCheckbox
              v-for="patent in approvedPatents"
              :key="patent.id"
              :model-value="displayForm.patent.includes(patent.id)"
              :label="patent.name"
              @update:model-value="(checked) => toggleDisplay('patent', patent.id, Boolean(checked))"
            />
            <UEmpty v-if="!approvedPatents.length" variant="naked" title="暂无已通过专利" />
          </section>

          <section class="space-y-3">
            <h3 class="text-sm font-medium">大创</h3>
            <UCheckbox
              v-for="innovation in approvedInnovations"
              :key="innovation.id"
              :model-value="displayForm.innovation.includes(innovation.id)"
              :label="innovation.name"
              @update:model-value="(checked) => toggleDisplay('innovation', innovation.id, Boolean(checked))"
            />
            <UEmpty v-if="!approvedInnovations.length" variant="naked" title="暂无已通过大创" />
          </section>
        </div>
      </template>

      <template #footer>
        <div class="flex w-full justify-end gap-2">
          <UButton
            color="neutral"
            variant="ghost"
            label="取消"
            @click="() => { openDisplay = false }"
          />
          <UButton :loading="savingDisplay" label="保存展示" @click="saveDisplay" />
        </div>
      </template>
    </UModal>

    <UModal
      v-model:open="openAward"
      :title="selectedAward ? '编辑奖项' : '添加奖项'"
    >
      <template #body>
        <UForm
          class="space-y-4"
          @submit.prevent="saveAward(selectedAward ? 'pending' : 'draft')"
        >
          <UAlert
            v-if="selectedAward?.status === 'approved'"
            color="warning"
            variant="subtle"
            title="修改已通过的奖项将会重新进入待审核状态"
          />
          <UFormField label="比赛" name="contestId" required>
            <USelect
              v-model="awardForm.contestId"
              :items="contestItems"
              class="w-full"
              placeholder="请选择比赛"
            />
          </UFormField>
          <UFormField label="级别" name="level" required>
            <USelect
              v-model="awardForm.level"
              :items="awardLevelItems"
              class="w-full"
              placeholder="请选择级别"
            />
          </UFormField>
          <UFormField label="类型" name="type" required>
            <USelect
              v-model="awardForm.type"
              :items="awardTypeItems"
              class="w-full"
              placeholder="请选择类型"
            />
          </UFormField>
          <UFormField label="获奖时间" name="date" required>
            <UInput v-model="awardForm.date" class="w-full" type="date" />
          </UFormField>
          <UFormField
            label="成员排序"
            name="members"
            description="按顺序输入成员用户名，顺序用于排名系数计算"
          >
            <ValidatedMemberTags v-model="awardMembersTags" class="w-full" />
          </UFormField>
          <UFormField label="佐证材料" name="evidences">
            <EvidenceUpload
              v-model="awardUploadFiles"
              :evidences="awardForm.evidences"
              @remove-evidence="removeEvidence(awardForm.evidences, $event)"
            />
          </UFormField>
        </UForm>
      </template>
      <template #footer>
        <div class="flex w-full justify-end gap-2">
          <UButton
            color="neutral"
            variant="ghost"
            label="取消"
            @click="() => { openAward = false }"
          />
          <UButton
            v-if="!selectedAward"
            :loading="savingAward"
            label="保存"
            @click="saveAward('draft')"
          />
          <UButton
            :loading="savingAward"
            label="保存并提交"
            @click="saveAward('pending')"
          />
        </div>
      </template>
    </UModal>

    <UModal v-model:open="openRecord" :title="currentRecordModalTitle">
      <template #body>
        <UForm class="space-y-4" @submit.prevent="saveRecord">
          <UAlert
            v-if="selectedRecordStatus === 'approved'"
            color="warning"
            variant="subtle"
            :title="`修改已通过的${currentRecordSectionTitle}将会重新进入待审核状态`"
          />
          <UFormField label="名称" name="name" required>
            <UInput v-model="recordForm.name" class="w-full" />
          </UFormField>
          <UFormField label="类型" name="type" required>
            <USelect
              v-model="recordForm.type"
              :items="currentRecordTypeItems"
              class="w-full"
              placeholder="请选择类型"
            />
          </UFormField>
          <template v-if="currentRecordKind === 'innovation'">
            <UFormField label="成果类型" name="sourceType" required>
              <USelect
                v-model="recordForm.sourceType"
                :items="innovationAchievementTypeItems"
                class="w-full"
                placeholder="请选择成果类型"
                @update:model-value="recordForm.sourceId = undefined"
              />
            </UFormField>
            <UFormField label="具体成果" name="sourceId" required>
              <USelect
                v-model="recordForm.sourceId"
                :items="currentInnovationSourceItems"
                class="w-full"
                placeholder="请选择具体成果"
              />
            </UFormField>
          </template>
          <UFormField label="时间" name="date" required>
            <UInput v-model="recordForm.date" class="w-full" type="date" />
          </UFormField>
          <UFormField
            label="成员排序"
            name="members"
            description="按顺序输入成员用户名，顺序用于排名系数计算"
          >
            <ValidatedMemberTags v-model="recordMembersTags" class="w-full" />
          </UFormField>
          <UFormField label="佐证材料" name="evidences">
            <EvidenceUpload
              v-model="recordUploadFiles"
              :evidences="recordForm.evidences"
              @remove-evidence="removeEvidence(recordForm.evidences, $event)"
            />
          </UFormField>
        </UForm>
      </template>
      <template #footer>
        <div class="flex w-full justify-end gap-2">
          <UButton
            color="neutral"
            variant="ghost"
            label="取消"
            @click="() => { openRecord = false }"
          />
          <UButton
            v-if="!selectedRecordId"
            :loading="savingRecord"
            label="保存"
            @click="saveRecordDraft"
          />
          <UButton
            :loading="savingRecord"
            label="保存并提交"
            @click="saveRecord"
          />
        </div>
      </template>
    </UModal>

    <UModal v-model:open="detailOpen" :title="detailModalTitle">
      <template #body>
        <div v-if="detailRecord" class="space-y-5">
          <p class="text-base font-semibold break-words text-highlighted">
            {{ detailHeading }}
          </p>

          <dl class="grid gap-x-6 gap-y-4 sm:grid-cols-2">
            <div v-if="detailKind === 'award'">
              <dt class="text-sm text-muted">级别</dt>
              <dd class="mt-1 text-sm text-highlighted">
                {{ t(`awards.level.${detailRecord.level}`) }}
              </dd>
            </div>
            <div>
              <dt class="text-sm text-muted">类型</dt>
              <dd class="mt-1 text-sm text-highlighted">{{ detailTypeText }}</dd>
            </div>
            <div v-if="detailKind === 'innovation'" class="sm:col-span-2">
              <dt class="text-sm text-muted">关联成果</dt>
              <dd class="mt-1 text-sm text-highlighted">
                {{ detailInnovationSourceText }}
              </dd>
            </div>
            <div>
              <dt class="text-sm text-muted">{{ detailDateLabel }}</dt>
              <dd class="mt-1 text-sm text-highlighted">{{ detailDateText }}</dd>
            </div>
            <div>
              <dt class="text-sm text-muted">证书时间</dt>
              <dd class="mt-1 text-sm text-highlighted">
                {{ detailCertificateDateText }}
              </dd>
            </div>
            <div class="sm:col-span-2">
              <dt class="text-sm text-muted">成员排序</dt>
              <dd v-if="detailMembers.length" class="mt-1 flex flex-wrap gap-1">
                <UBadge
                  v-for="(member, index) in detailMembers"
                  :key="`${member}-${index}`"
                  color="neutral"
                  variant="soft"
                  size="sm"
                >
                  {{ member }}
                </UBadge>
              </dd>
              <dd v-else class="mt-1 text-sm text-highlighted">—</dd>
            </div>
          </dl>

          <div class="space-y-2">
            <p class="text-sm text-muted">佐证材料</p>
            <EvidencePreview :evidences="detailRecord.evidences || []" />
          </div>
        </div>
      </template>
      <template #footer>
        <div class="flex w-full justify-end">
          <UButton
            color="neutral"
            variant="ghost"
            label="关闭"
            @click="detailOpen = false"
          />
        </div>
      </template>
    </UModal>
  </UContainer>
</template>
