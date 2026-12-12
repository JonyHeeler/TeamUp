import { useState, type FormEvent } from "react";
import { ApiError, authApi, type Schemas } from "../../api/client";
import { copy } from "../../copy";
import { AvatarPicker } from "../../ui/AvatarPicker";
import { Button } from "../../ui/Button";
import { Dialog, useAction } from "../shared";
import { returnToCenter, type AuthProps } from "./accountAccess";
import PasswordField from "./PasswordField";

/** 登录现有账号，或在用户选好头像后注册。 */
export default function CredentialsForm({
  setMe,
  navigate,
  admin = false,
}: Pick<AuthProps, "setMe" | "navigate"> & { admin?: boolean }) {
  const { run, busy } = useAction();
  const [registration, setRegistration] =
    useState<Schemas["AuthCredentials"]>();
  const [avatarId, setAvatarId] = useState<Schemas["AvatarId"] | "">("");

  /** 检查现有账号，只有未注册时才打开必选的头像步骤。 */
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const credentials = {
      studentId: String(form.get("studentId")).trim(),
      password: String(form.get("password")),
    };
    void run(
      async () => {
        try {
          return await authApi.login(credentials);
        } catch (error) {
          if (
            admin ||
            !(error instanceof ApiError) ||
            error.code !== "student_not_registered"
          )
            throw error;
          return null;
        }
      },
      (user) => {
        if (!user) {
          setAvatarId("");
          setRegistration(credentials);
          return;
        }
        const target = admin ? "/admin" : returnToCenter();
        setMe(user);
        navigate(
          !user.avatarId
            ? `/onboarding/avatar?returnTo=${encodeURIComponent(target)}`
            : target,
          undefined,
          true,
        );
      },
      { success: (user) => (user ? "登录成功" : undefined) },
    );
  }

  /** 仅在选定头像后创建账号。 */
  function register(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!registration || !avatarId) return;
    void run(
      () => authApi.register({ ...registration, avatarId }),
      (user) => {
        setRegistration(undefined);
        setMe(user);
        navigate("/onboarding", undefined, true);
      },
      { success: "学号未注册，已为你创建账号" },
    );
  }

  return (
    <div className="auth-card">
      <form
        onSubmit={submit}
        className="auth-form"
        aria-label={admin ? "管理员登录" : "账号入口"}
      >
        <div className="auth-field">
          <label htmlFor="auth-student">学号</label>
          <input
            id="auth-student"
            name="studentId"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            minLength={4}
            maxLength={32}
            required
          />
        </div>
        <PasswordField label="TeamUP 密码" />
        <Button type="submit" disabled={busy}>
          {busy ? "提交中…" : admin ? "登录" : "继续"}
        </Button>
      </form>
      <button
        type="button"
        className="auth-link auth-help"
        disabled={busy}
        onClick={() => navigate("/reset-password")}
      >
        忘记密码？
      </button>
      {registration && (
        <Dialog
          title="选择头像并注册"
          closeLabel={copy.close}
          close={() => setRegistration(undefined)}
          busy={busy}
        >
          <form className="auth-form avatar-picker-form" onSubmit={register}>
            <AvatarPicker
              value={avatarId}
              onChange={setAvatarId}
              required
              disabled={busy}
            />
            <div className="auth-actions">
              <Button type="submit" disabled={busy || !avatarId}>
                {busy ? "正在创建账号…" : "创建账号"}
              </Button>
            </div>
          </form>
        </Dialog>
      )}
    </div>
  );
}
