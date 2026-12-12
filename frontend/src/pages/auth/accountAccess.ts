import type { Me, Schemas } from "../../api/client";
import type { Navigate } from "../shared";

export type AuthProps = {
  me: Me | null;
  setMe: (me: Me | null) => void;
  navigate: Navigate;
};

/** 登录后返回请求的站内页面，默认进入个人中心。 */
export function returnToCenter() {
  const target = new URLSearchParams(window.location.search).get("returnTo");
  const allowed =
    /^\/(admin|teams(?:\/new)?|people|center(?:\/(?:profile|resume|security))?)(?:\?.*)?$/;
  return target && allowed.test(target) ? target : "/center";
}

/** 判断当前身份是否拥有后台访问权限。 */
export function hasAdminAccess(
  me: Me | null,
): me is Schemas["StudentSessionUser"] & { isAdmin: true; persona?: never } {
  return Boolean(me && "kind" in me && me.isAdmin);
}
