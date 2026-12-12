import { showToast } from "../ui/ActionToast";
import { Button } from "../ui/Button";
import { Heading, type Navigate } from "./shared";
import "./auth.css";
import AccountSecurity from "./auth/AccountSecurity";
import CredentialsForm from "./auth/CredentialsForm";
import FirstAvatarPage from "./auth/FirstAvatarPage";
import type { AuthProps } from "./auth/accountAccess";

export type AuthPage =
  "login" | "admin-login" | "reset" | "security" | "onboarding" | "avatar";
const adminQq = "2648335990";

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
  if (page === "avatar" && me && "kind" in me)
    return <FirstAvatarPage me={me} setMe={setMe} navigate={navigate} />;
  return (
    <div className="auth-page auth-simple">
      <Heading
        title={
          page === "reset"
            ? "找回密码"
            : page === "security"
              ? "账号安全"
              : page === "avatar"
                ? "选择头像"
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
