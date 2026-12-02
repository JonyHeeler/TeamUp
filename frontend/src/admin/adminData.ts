import type { AccountAction, AdminRow, AdminSection } from "./adminApi";

export const queues = {
  accounts: {
    label: "账号管理",
    search: "输入学号或昵称",
    filters: { active: "正常", suspended: "已停用", unverified: "待核验" },
  },
  profiles: {
    label: "名片管理",
    search: "输入学号或昵称",
    filters: { public: "已公开", private: "未公开", hidden: "已隐藏" },
  },
  recruitments: {
    label: "招募管理",
    search: "输入队伍名、队号、比赛或队长昵称",
    filters: { public: "已发布", unpublished: "未发布", hidden: "已隐藏" },
  },
  audit: { label: "操作记录", search: "", filters: {} },
} satisfies Record<
  AdminSection,
  { label: string; search: string; filters: Record<string, string> }
>;

export const accountActions = {
  verify: {
    label: "标记已核验",
    effect: "确认已通过校方渠道核对该同学的身份。",
  },
  suspend: {
    label: "停用账号",
    effect: "该账号将退出登录，名片将从公开列表移除，已发布的招募将下架。",
  },
  restore: {
    label: "恢复账号",
    effect:
      "允许该同学重新登录。名片按原公开设置展示，下架的招募需由队长重新发布。",
  },
  reset_password: {
    label: "重置密码",
    effect: "现有登录会话将失效。请通过可信渠道把临时密码交给账号本人。",
  },
} satisfies Record<AccountAction, { label: string; effect: string }>;

const auditLabels: Record<string, string> = {
  verified: "核验账号",
  status_suspended: "停用账号",
  status_active: "恢复账号",
  password_reset: "重置密码",
  profile_hidden: "隐藏名片",
  profile_restored: "恢复名片",
  recruitment_hidden: "隐藏招募",
  recruitment_restored: "恢复招募",
  admin_granted: "授予管理权限",
  admin_revoked: "撤销管理权限",
};

const clock = new Intl.DateTimeFormat("zh-CN", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Shanghai",
});

export const adminTime = (timestamp: string) =>
  clock.format(new Date(timestamp));

/** 根据记录类型生成队列标题和状态。 */
export function rowDisplay(row: AdminRow) {
  if ("action" in row)
    return {
      id: row.id,
      title: auditLabels[row.action] ?? row.action,
      context: row.targetReference
        ? `${row.targetLabel} · ${row.targetReference}`
        : row.targetLabel,
      badge: "",
      tone: "neutral",
    };
  if ("verifiedAt" in row)
    return {
      id: row.userId,
      title: row.nickname,
      context: row.isAdmin ? `${row.studentId} · 管理员` : row.studentId,
      badge:
        row.status === "suspended"
          ? "已停用"
          : row.verifiedAt
            ? "已核验"
            : "待核验",
      tone:
        row.status === "suspended"
          ? "neutral"
          : row.verifiedAt
            ? "blue"
            : "orange",
    };
  if ("listed" in row)
    return {
      id: row.userId,
      title: row.nickname,
      context: row.studentId,
      badge: row.moderationHidden
        ? "已隐藏"
        : row.accountActive && row.listed
          ? "已公开"
          : "未公开",
      tone: row.moderationHidden
        ? "orange"
        : row.accountActive && row.listed
          ? "blue"
          : "neutral",
    };
  const publicRecruitment =
    row.isPublished && row.accountActive && row.publishedCompetition;
  return {
    id: row.id,
    title: row.teamName,
    context: `${row.competition} · ${row.teamNumber}`,
    badge: row.moderationHidden
      ? "已隐藏"
      : publicRecruitment
        ? "已发布"
        : "未发布",
    tone: row.moderationHidden
      ? "orange"
      : publicRecruitment
        ? "blue"
        : "neutral",
  };
}
