import {
  lazy,
  Suspense,
  useState,
  type ComponentType,
  type ReactElement,
} from "react";
import type { AvatarProps } from "@winkfold/avatars";
import { BloomAvatar } from "@winkfold/avatars/bloom";
import "./user-avatar.css";

const ChosenAvatar = lazy<ComponentType<AvatarProps>>(() =>
  import("@winkfold/avatars").then(
    ({ Avatar }) => ({ default: Avatar }),
    () => ({ default: AvatarSilhouette }),
  ),
);

/** 在头像缺失或图库不可用时保留原来的账号图标和尺寸。 */
function AvatarSilhouette({ size = 32 }: { size?: number | string }) {
  return (
    <svg
      className="user-avatar"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="8" r="3.1" />
      <path d="M5 19a7.2 7.2 0 0 1 14 0" />
    </svg>
  );
}

/** 显示自定义头像，图片无法加载时显示默认头像。 */
function AvatarPhoto({
  src,
  size,
  fallback,
}: {
  src: string;
  size: number;
  fallback: ReactElement;
}) {
  const [failed, setFailed] = useState(false);
  if (failed) return fallback;
  return (
    <img
      className="user-avatar"
      src={src}
      width={size}
      height={size}
      alt=""
      onError={() => setFailed(true)}
    />
  );
}

/** 用稳定的账号 ID 生成装饰性头像，兼容缺少 ID 的旧记录。 */
export function UserAvatar({
  userId,
  avatarId,
  src,
  size = 32,
}: {
  userId?: string | null;
  avatarId?: string | null;
  src?: string | null;
  size?: number;
}) {
  const avatarProps = {
    className: "user-avatar",
    name: userId ?? undefined,
    size,
    shape: "circle",
    motion: "off",
    embedStyles: false,
    "aria-hidden": true,
  } as const;
  const bloomChoice = avatarId?.startsWith("bloom/") ? avatarId : undefined;
  const silhouette = <AvatarSilhouette size={size} />;
  const fallback =
    avatarId && !bloomChoice ? (
      <Suspense fallback={silhouette}>
        <ChosenAvatar {...avatarProps} avatar={avatarId} variant="bloom" />
      </Suspense>
    ) : userId?.trim() || bloomChoice ? (
      <BloomAvatar {...avatarProps} avatar={bloomChoice} />
    ) : (
      silhouette
    );
  const photo = src?.trim();
  return photo ? (
    <AvatarPhoto key={photo} src={photo} size={size} fallback={fallback} />
  ) : (
    fallback
  );
}
