import { useRef } from "react";
import type { AuthMode, Me, Persona } from "../api/client";
import { copy as t } from "../copy";
import { BrandMark } from "../Welcome";
import type { usePageNavigation } from "../ui/usePageNavigation";

const tripleClickWindow = 950;

/** 提供主导航和当前环境的账号入口。 */
export default function AppHeader({
  page,
  mode,
  me,
  restoring,
  switching,
  move,
  switchPersona,
  loginHref = "/login",
}: {
  page: string;
  mode: AuthMode | null;
  me: Me | null;
  restoring: boolean;
  switching: boolean;
  move: ReturnType<typeof usePageNavigation>["move"];
  switchPersona: (persona: Persona) => Promise<void>;
  loginHref?: string;
}) {
  const taps = useRef({ count: 0, startedAt: 0 });

  /** 单击返回首页，连续三击打开节奏彩蛋。 */
  function tapBrand() {
    const now = performance.now();
    if (now - taps.current.startedAt > tripleClickWindow)
      taps.current.count = 0;
    taps.current.count += 1;
    if (taps.current.count === 1) {
      taps.current.startedAt = now;
      move("/", undefined, "push", false);
    }
    if (taps.current.count === 3) {
      taps.current.count = 0;
      move("/rhythm", undefined, "push", false);
    }
  }

  const activeTab =
    page === "teams"
      ? 1
      : page === "people"
        ? 2
        : ["center", "profile", "resume", "security", "onboarding"].includes(
              page,
            )
          ? 3
          : 0;
  return (
    <header className="topbar">
      <div className="toolbar">
        <button
          className="brand"
          aria-label={t.brand + " · " + t.brandEnglish}
          onClick={tapBrand}
        >
          <span className="brand-mark" aria-hidden="true">
            <BrandMark />
          </span>
          <span className="brand-wordmark">
            {t.brand}
            <span lang="en">{t.brandEnglish}</span>
          </span>
        </button>
        <nav aria-label={t.navigation} data-tab={activeTab}>
          {page !== "admin" && (
            <span className="nav-indicator" aria-hidden="true" />
          )}
          <button
            aria-current={
              ["welcome", "competition", "about"].includes(page)
                ? "page"
                : undefined
            }
            onClick={() => move("/")}
          >
            {t.welcome}
          </button>
          <button
            aria-current={page === "teams" ? "page" : undefined}
            onClick={() => move("/teams")}
          >
            {t.teams}
          </button>
          <button
            aria-current={page === "people" ? "page" : undefined}
            onClick={() => move("/people")}
          >
            {t.people}
          </button>
          <button
            aria-current={
              [
                "center",
                "profile",
                "resume",
                "security",
                "onboarding",
              ].includes(page)
                ? "page"
                : undefined
            }
            onClick={() => move("/center")}
          >
            {t.center}
          </button>
        </nav>
        <div className="toolbar-actions">
          {mode === "demo" ? (
            <select
              aria-label={t.persona}
              className="persona"
              value={me?.persona ?? ""}
              disabled={restoring || switching}
              onChange={(event) =>
                void switchPersona(event.target.value as Persona)
              }
            >
              <option value="" disabled>
                {t.choosePersona}
              </option>
              <option value="captain">
                {t.captain}
                {me?.persona === "captain" && me ? " · " + me.nickname : ""}
              </option>
              <option value="candidate-a">
                {t.candidateA}
                {me?.persona === "candidate-a" && me ? " · " + me.nickname : ""}
              </option>
              <option value="candidate-b">
                {t.candidateB}
                {me?.persona === "candidate-b" && me ? " · " + me.nickname : ""}
              </option>
              <option value="candidate-c">
                同学丙
                {me?.persona === "candidate-c" && me ? " · " + me.nickname : ""}
              </option>
            </select>
          ) : mode === "student" && !restoring ? (
            me ? (
              <button
                type="button"
                className="account-entry"
                title={`${me.nickname}，账号安全`}
                aria-label={`${me.nickname}，账号安全`}
                aria-current={page === "security" ? "page" : undefined}
                onClick={() => move("/center/security")}
              >
                <svg
                  viewBox="0 0 24 24"
                  width="22"
                  height="22"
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
              </button>
            ) : page !== "login" && page !== "admin" ? (
              <button
                type="button"
                className="account-entry"
                title="登录"
                aria-label="登录"
                onClick={() => move(loginHref)}
              >
                <svg
                  viewBox="0 0 24 24"
                  width="22"
                  height="22"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M13 4h5a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-5M3 12h11m-4-4 4 4-4 4" />
                </svg>
              </button>
            ) : null
          ) : null}
        </div>
      </div>
    </header>
  );
}
