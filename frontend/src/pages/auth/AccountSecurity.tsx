import { useState, type FormEvent } from "react";
import { authApi, type Me } from "../../api/client";
import { Button } from "../../ui/Button";
import { UserAvatar } from "../../ui/UserAvatar";
import { Back, Heading, useAction } from "../shared";
import AvatarSettingsDialog from "./AvatarSettingsDialog";
import PasswordField from "./PasswordField";
import { hasAdminAccess, type AuthProps } from "./accountAccess";

/** 验证当前密码并保存新密码。 */
function PasswordChange({
  onChanged,
  onCancel,
}: {
  onChanged: () => void;
  onCancel: () => void;
}) {
  const { run, busy } = useAction();

  /** 提交当前密码和新密码。 */
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    void run(
      () =>
        authApi.change({
          currentPassword: String(form.get("currentPassword")),
          password: String(form.get("password")),
        }),
      onChanged,
      { success: "密码已更新，请重新登录。" },
    );
  }

  return (
    <form
      className="auth-form auth-change"
      id="account-password-change"
      onSubmit={submit}
    >
      <div className="auth-field">
        <label htmlFor="auth-current-password">当前密码</label>
        <input
          id="auth-current-password"
          name="currentPassword"
          type="password"
          autoComplete="current-password"
        />
      </div>
      <PasswordField label="新密码" newPassword />
      <div className="auth-actions">
        <Button type="submit" disabled={busy}>
          {busy ? "保存中…" : "更新密码"}
        </Button>
        <button
          type="button"
          className="auth-link"
          disabled={busy}
          onClick={onCancel}
        >
          取消
        </button>
      </div>
    </form>
  );
}

/** 提供头像设置、改密、退出与管理后台入口。 */
export default function AccountSecurity({
  me,
  setMe,
  navigate,
}: AuthProps & { me: Me }) {
  const [editing, setEditing] = useState(false);
  const [editingAvatar, setEditingAvatar] = useState(false);
  const { run, busy } = useAction();

  /** 清除当前身份并返回登录页。 */
  function returnToLogin() {
    setMe(null);
    navigate("/login", undefined, true);
  }

  return (
    <div className="auth-page auth-security">
      <Back label="返回个人中心" onClick={() => navigate("/center")} />
      <Heading title="账号安全" />
      <div className="auth-card auth-settings">
        <div className="auth-identity">
          <div className="motion-reveal" key={me.avatarId ?? "default"}>
            <UserAvatar userId={me.userId} avatarId={me.avatarId} size={44} />
          </div>
          <div>
            <small>当前账号</small>
            <strong>{me.nickname}</strong>
          </div>
        </div>
        {"kind" in me && (
          <button
            type="button"
            className="auth-setting"
            aria-haspopup="dialog"
            disabled={busy}
            onClick={() => setEditingAvatar(true)}
          >
            更换头像 <span className="chevron" aria-hidden="true" />
          </button>
        )}
        {hasAdminAccess(me) && (
          <button
            type="button"
            className="auth-setting"
            onClick={() => navigate("/admin")}
          >
            管理后台 <span className="chevron" aria-hidden="true" />
          </button>
        )}
        <button
          type="button"
          className="auth-setting"
          aria-expanded={editing}
          disabled={busy}
          onClick={() => setEditing(true)}
        >
          修改密码 <span className="chevron" aria-hidden="true" />
        </button>
        {editing ? (
          <PasswordChange
            onChanged={returnToLogin}
            onCancel={() => setEditing(false)}
          />
        ) : (
          <button
            type="button"
            className="auth-setting auth-signout"
            disabled={busy}
            onClick={() =>
              void run(authApi.logout, () => returnToLogin(), {
                success: "已退出登录",
              })
            }
          >
            {busy ? "退出中…" : "退出登录"}
          </button>
        )}
      </div>
      {editingAvatar && (
        <AvatarSettingsDialog
          me={me}
          onSaved={setMe}
          close={() => setEditingAvatar(false)}
        />
      )}
    </div>
  );
}
