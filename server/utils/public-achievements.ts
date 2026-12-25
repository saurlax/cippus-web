// 非本人、非管理员的公开主页只返回展示所需的摘要与计数，不下发成员名单、证书时间和佐证材料地址。
export function toPublicAchievementSummary(record: any) {
  const {
    members = [],
    evidences = [],
    certificateEvidences = [],
    ...rest
  } = record;

  return {
    ...rest,
    members: [],
    evidences: [],
    certificateEvidences: [],
    certificateDate: null,
    certificateStatus: "none",
    memberCount: Array.isArray(members) ? members.length : 0,
    evidenceCount: Array.isArray(evidences) ? evidences.length : 0,
  };
}
