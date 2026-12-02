import { useState, type FormEvent } from "react";
import { ApiError, authApi, type Me, type Schemas } from "../api/client";
import { showToast } from "../ui/ActionToast";
import { Button } from "../ui/Button";
import { Back, Heading, useAction, type Navigate } from "./shared";
import "./auth.css";

export type AuthPage =
  "login" | "admin-login" | "reset" | "security" | "onboarding";
const adminQq = "2648335990";

type AuthProps = {
  me: Me | null;
  setMe: (me: Me | null) => void;
  navigate: Navigate;
};

export function hasAdminAccess(
  me: Me | null,
): me is Schemas["StudentSessionUser"] & { isAdmin: true; persona?: never } {
  return Boolean(me && "kind" in me && me.isAdmin);
}

/** 登录后返回请求的站内页面，默认进入个人中心。 */
function returnToCenter() {
  const target = new URLSearchParams(window.location.search).get("returnTo");
  const allowed =
    /^\/(teams(?:\/new)?|people|center(?:\/(?:profile|resume|security))?)(?:\?.*)?$/;
  return target && allowed.test(target) ? target : "/center";
}

function PasswordField({
  label,
  newPassword = false,
}: {
  label: string;
  newPassword?: boolean;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="auth-field">
      <label htmlFor="auth-password">{label}</label>
      <div className="auth-password">
        <input
          id="auth-password"
          name="password"
          type={visible ? "text" : "password"}
          autoComplete={newPassword ? "new-password" : "current-password"}
        />
        <button
          type="button"
          className="auth-reveal"
          aria-controls="auth-password"
          onClick={() => setVisible(!visible)}
        >
          {visible ? "隐藏密码" : "显示密码"}
        </button>
      </div>
    </div>
  );
}

function CredentialsForm({
  setMe,
  navigate,
  admin = false,
}: Pick<AuthProps, "setMe" | "navigate"> & { admin?: boolean }) {
  const { run, busy } = useAction();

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
          return { user: await authApi.login(credentials), created: false };
        } catch (error) {
          if (
            admin ||
            !(error instanceof ApiError) ||
            error.code !== "student_not_registered"
          )
            throw error;
          return { user: await authApi.register(credentials), created: true };
        }
      },
      ({ user, created }) => {
        setMe(user);
        navigate(
          admin ? "/admin" : created ? "/onboarding" : returnToCenter(),
          undefined,
          true,
        );
      },
      {
        success: ({ created }) =>
          created ? "学号未注册，已为你创建账号" : "登录成功",
      },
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
    </div>
  );
}

function PasswordChange({
  onChanged,
  onCancel,
}: {
  onChanged: () => void;
  onCancel: () => void;
}) {
  const { run, busy } = useAction();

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

function AccountSecurity({ me, setMe, navigate }: AuthProps & { me: Me }) {
  const [editing, setEditing] = useState(false);
  const { run, busy } = useAction();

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
          <small>当前账号</small>
          <strong>{me.nickname}</strong>
        </div>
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
    </div>
  );
}

/** 邀请刚注册的同学填写组队名片。 */
function ProfileOnboarding({ navigate }: { navigate: Navigate }) {
  return (
    <section
      className="auth-page profile-onboarding"
      aria-labelledby="onboarding-title"
    >
      <div className="onboarding-content">
        <h1 id="onboarding-title" tabIndex={-1}>
          让队友认识你
        </h1>
        <p>在名片上写下你的技能和想承担的任务，让合适的队伍找到你。</p>
        <div className="auth-actions">
          <Button type="button" onClick={() => navigate("/center/profile")}>
            完善个人名片 <span aria-hidden="true">→</span>
          </Button>
          <button
            type="button"
            className="auth-link"
            onClick={() => navigate("/center", undefined, true)}
          >
            稍后再说
          </button>
        </div>
      </div>
      <div className="onboarding-visual" aria-hidden="true">
        <div className="onboarding-preview">
          <img
            src={import.meta.env.BASE_URL + "brand/high-five-mark.svg"}
            width={48}
            height={48}
            alt=""
          />
          <span className="onboarding-preview-name" />
          <span className="onboarding-preview-line" />
          <div className="onboarding-preview-tags">
            <span />
            <span />
            <span />
          </div>
        </div>
      </div>
    </section>
  );
}

/** 渲染学号入口、密码帮助及登录后的账号设置。 */
export default function AuthPages({
  page,
  me,
  setMe,
  navigate,
}: AuthProps & { page: AuthPage }) {
  if (page === "login" || page === "admin-login") {
    const admin = page === "admin-login";
    return (
      <div className="auth-page auth-entry">
        <div className="auth-intro">
          <Heading title={admin ? "管理员登录" : "登录或注册"} />
          <p>
            {admin
              ? "请使用已获授权的 TeamUP 学号账号登录。"
              : "学号首次使用时会创建账号。"}
          </p>
          <img
            src={import.meta.env.BASE_URL + "brand/high-five.svg"}
            width={220}
            height={150}
            alt=""
          />
        </div>
        <CredentialsForm setMe={setMe} navigate={navigate} admin={admin} />
      </div>
    );
  }
  if (page === "security" && me)
    return <AccountSecurity me={me} setMe={setMe} navigate={navigate} />;
  if (page === "onboarding" && me)
    return <ProfileOnboarding navigate={navigate} />;
  return (
    <div className="auth-page auth-simple">
      <Heading
        title={
          page === "reset"
            ? "找回密码"
            : page === "security"
              ? "账号安全"
              : "完善个人名片"
        }
      />
      <div className="auth-card">
        {page === "reset" ? (
          <>
            <p>
              请私聊 TeamUP 管理员，提供学号供核对。管理员会为你设置新密码。
            </p>
            <div className="auth-contact">
              <span>管理员 QQ</span>
              <strong>{adminQq}</strong>
            </div>
            <div className="auth-actions">
              <Button
                type="button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(adminQq);
                    showToast("已复制管理员 QQ", "success");
                  } catch {
                    showToast("请手动复制管理员 QQ", "error");
                  }
                }}
              >
                复制 QQ 号
              </Button>
              <button
                type="button"
                className="auth-link"
                onClick={() => navigate("/login")}
              >
                返回登录
              </button>
            </div>
          </>
        ) : (
          <Button
            type="button"
            onClick={() =>
              navigate(
                page === "security"
                  ? "/login?returnTo=%2Fcenter%2Fsecurity"
                  : "/login",
              )
            }
          >
            前往登录
          </Button>
        )}
      </div>
    </div>
  );
}
