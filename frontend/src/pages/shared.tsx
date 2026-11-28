import { toast } from "sonner";
import { useEffect, useId, type ReactNode } from "react";
import { copy as t } from "../copy";

import type { Notice } from "../pageTypes";
import { showToast } from "../ui/ActionToast";

export { Dialog } from "../ui/Dialog";
export type { Notice, Navigate, PageProps } from "../pageTypes";
export { describeError, useAction, useResource } from "./useRequest";

/** 显示页面标题。 */
export function Heading({
  title,
  children,
}: {
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className="page-heading">
      <h1 tabIndex={-1}>{title}</h1>
      {children}
    </div>
  );
}

/** 显示返回操作。 */
export function Back({
  label,
  onClick,
}: {
  label: string;
  onClick: () => void;
}) {
  return (
    <button className="back" onClick={onClick}>
      <span className="chevron left" aria-hidden="true" />
      {label}
    </button>
  );
}

/** 通过提示消息显示操作结果。 */
export function Feedback({
  error,
  notice,
}: {
  error?: string;
  notice?: Notice;
}) {
  const message = error || (notice ? t[notice] : "");
  useEffect(() => {
    if (!message) return;
    let active = true;
    let id: ReturnType<typeof showToast> | undefined;
    // Wait for the enclosing dialog and its toaster to mount.
    queueMicrotask(() => {
      if (!active) return;
      id = showToast(message, error ? "error" : "success", true);
    });
    return () => {
      active = false;
      if (id !== undefined) toast.dismiss(id);
    };
  }, [error, message]);
  return null;
}

/** 编辑意向附言。 */
export function IntentMessage({
  value,
  onChange,
  kind,
}: {
  value: string;
  onChange: (value: string) => void;
  kind: "apply" | "invite" | "personal" | "response";
}) {
  const hintId = useId();
  const responding = kind === "response";
  const placeholders = {
    apply: t.applyHint,
    invite: t.inviteHint,
    personal: "说说想和对方交流或合作的方向。",
    response: "可以补充你的想法或下一步安排。",
  };
  return (
    <label className="intent-message">
      <span>{responding ? "回应" : t.intentMessage}</span>
      <textarea
        rows={3}
        maxLength={300}
        value={value}
        placeholder={placeholders[kind]}
        aria-describedby={hintId}
        onChange={(event) => onChange(event.target.value)}
      />
      <small id={hintId} className="consent">
        {responding ? "回应选填，最多 300 字。" : t.optionalMessage}
      </small>
    </label>
  );
}

/** 生成赛事对应的队伍列表地址。 */
export function teamsHref(competitionId?: string) {
  const path = "/teams";
  return competitionId
    ? path + "?" + new URLSearchParams({ competition: competitionId })
    : path;
}
