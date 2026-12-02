import { request, send, write } from "../api/http";
import type { Schemas } from "../api/types";

type Lists = {
  accounts: Schemas["AdminAccountList"];
  profiles: Schemas["AdminProfileList"];
  recruitments: Schemas["AdminRecruitmentList"];
  audit: Schemas["AdminAuditList"];
};

export type AdminSection = keyof Lists;
export type AdminOverview = Schemas["AdminOverview"];
export type AdminRow = Lists[AdminSection]["items"][number];
export type AccountAction = Schemas["AdminAccountAction"]["action"];

export const adminApi = {
  overview: () => request<AdminOverview>("/admin/overview"),
  list: (section: AdminSection, q: string, status: string, page: number) => {
    const params = new URLSearchParams({ page: String(page) });
    if (q) params.set("q", q);
    if (status) params.set("status", status);
    return request<Lists[AdminSection]>(`/admin/${section}?${params}`);
  },
  account: (id: string, action: AccountAction, reason: string) =>
    request<Schemas["AdminAccountActionResult"]>(
      `/admin/accounts/${encodeURIComponent(id)}/actions`,
      write("POST", { action, reason }),
    ),
  moderate: (
    section: "profiles" | "recruitments",
    id: string,
    hidden: boolean,
    reason: string,
  ) =>
    send(
      `/admin/${section}/${encodeURIComponent(id)}/moderation`,
      write("PATCH", { hidden, reason }),
    ),
};
