import { useState } from "react";
import { resolveBloomAvatar } from "@winkfold/avatars/bloom";
import { ApiError, api, authApi, type Schemas } from "../../api/client";
import { AvatarPicker } from "../../ui/AvatarPicker";
import { Button } from "../../ui/Button";
import { Heading, useAction } from "../shared";
import { returnToCenter, type AuthProps } from "./accountAccess";

/** 让已有账号在登录后保留自动分配的头像，或选用图库里的其他款式。 */
export default function FirstAvatarPage({
  me,
  setMe,
  navigate,
}: Omit<AuthProps, "me"> & { me: Schemas["StudentSessionUser"] }) {
  const defaultAvatarId = resolveBloomAvatar({ name: me.userId })
    .id as Schemas["AvatarId"];
  const [avatarId, setAvatarId] = useState(defaultAvatarId);
  const { run, busy } = useAction();

  /** 保存一次头像选择，然后返回登录前请求的页面。 */
  function save(next: Schemas["AvatarId"]) {
    const target = returnToCenter();
    void run(
      async () => {
        try {
          return await authApi.chooseAvatar({ avatarId: next });
        } catch (error) {
          if (
            !(error instanceof ApiError) ||
            error.code !== "avatar_already_selected"
          )
            throw error;
          return api.me();
        }
      },
      (user) => {
        setMe(user);
        navigate(target, undefined, true);
      },
    );
  }

  return (
    <section className="auth-page">
      <Heading title="选择头像" />
      <div className="auth-card">
        {me.avatarId ? (
          <Button onClick={() => navigate(returnToCenter(), undefined, true)}>
            继续
          </Button>
        ) : (
          <form
            className="auth-form"
            onSubmit={(event) => {
              event.preventDefault();
              save(avatarId);
            }}
          >
            <AvatarPicker
              value={avatarId}
              onChange={setAvatarId}
              required
              disabled={busy}
            />
            <div className="auth-actions">
              <Button type="submit" disabled={busy}>
                {busy ? "正在保存…" : "确认头像"}
              </Button>
              <button
                type="button"
                className="auth-link"
                disabled={busy}
                onClick={() => save(defaultAvatarId)}
              >
                保留已分配的头像
              </button>
            </div>
          </form>
        )}
      </div>
    </section>
  );
}
