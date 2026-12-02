import type { Me, Schemas } from "../../api/client";
import type { Navigate } from "../shared";

export type AuthProps = {
  me: Me | null;
  setMe: (me: Me | null) => void;
  navigate: Navigate;
};

/** 判断当前身份是否拥有后台访问权限。 */
export function hasAdminAccess(
  me: Me | null,
): me is Schemas["StudentSessionUser"] & { isAdmin: true; persona?: never } {
  return Boolean(me && "kind" in me && me.isAdmin);
}
