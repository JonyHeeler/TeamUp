import { ActionToaster, showToast } from "./ui/ActionToast";
import { usePageNavigation } from "./ui/usePageNavigation";
import { useCenterNavigation } from "./ui/useCenterNavigation";
import { useCenterDashboard } from "./pages/centerData";
import { Fragment, lazy, Suspense, useEffect, useRef, useState } from "react";
import {
  api,
  authApi,
  type AuthMode,
  type Me,
  type Persona,
} from "./api/client";
import { copy as t } from "./copy";
import AppHeader from "./ui/AppHeader";
import { Button } from "./ui/Button";
import WelcomePage from "./pages/WelcomePage";
import { LoadingStatus } from "./pages/LoadingStatus";
import { useTeamDiscovery } from "./pages/teamDiscovery";
import AboutPage from "./pages/AboutPage";
import TeamsPage from "./pages/TeamsPage";
import PeoplePage from "./pages/PeoplePage";
import CenterPage from "./pages/CenterPage";
import EditProfilePage from "./pages/EditProfilePage";
import ResumePage from "./pages/ResumePage";
import CompetitionPage from "./pages/CompetitionPage";
import type { AuthPage } from "./pages/AuthPages";
import { hasAdminAccess } from "./pages/auth/accountAccess";
import { Heading, describeError, type Navigate } from "./pages/shared";
import "./style.css";
import "./ui/motion.css";

const RhythmGame = lazy(() => import("./rhythm/RhythmGame"));
const AdminPage = lazy(() => import("./admin/AdminPage"));
const AuthPages = lazy(() => import("./pages/AuthPages"));

const pages = new Map([
  ["/admin", "admin"],
  ["/about", "about"],
  ["/teams", "teams"],
  ["/teams/new", "center"],
  ["/people", "people"],
  ["/center", "center"],
  ["/center/profile", "profile"],
  ["/center/resume", "resume"],
]);
const accountPages = new Map<string, AuthPage>([
  ["/login", "login"],
  ["/register", "login"],
  ["/reset-password", "reset"],
  ["/center/security", "security"],
  ["/onboarding", "onboarding"],
  ["/onboarding/avatar", "avatar"],
]);

/** 管理会话、路由以及页面切换。 */
export default function App() {
  const [me, setMe] = useState<Me | null>(null);
  const mock = import.meta.env.VITE_TEAMUP_MOCK === "true";
  const [mode, setMode] = useState<AuthMode | null>(mock ? "demo" : null);
  const [restoring, setRestoring] = useState(true);
  const [switching, setSwitching] = useState(false);
  const switchingRef = useRef(false);
  const {
    location,
    setLocation,
    move: movePage,
  } = usePageNavigation(switching);
  const [path, search] = location.href.split("?");
  const accountPage = accountPages.get(path);
  const competitionPageId = path.match(
    /^\/competitions\/(mcm-icm|ai-agent-campus|projects-other)$/,
  )?.[1];
  const page = competitionPageId
    ? "competition"
    : (accountPage ?? pages.get(path) ?? "welcome");
  const competitionId = new URLSearchParams(search).get("competition") ?? "";
  const discovery = useTeamDiscovery({
    teamView:
      path !== "/rhythm" &&
      ["welcome", "about", "competition", "teams"].includes(page)
        ? page
        : undefined,
    showPeople: page === "people",
    scope:
      !restoring && !switching && (mode === "demo" || mode === "student" || me)
        ? [mode, me?.userId].join(":")
        : undefined,
  });
  const centerUserId = restoring || switching ? undefined : me?.userId;
  const dashboard = useCenterDashboard(
    centerUserId,
    page === "center",
    path !== "/rhythm" && ["welcome", "teams", "people"].includes(page),
  );
  const { navigate: move, cancel: cancelPendingCenter } = useCenterNavigation(
    movePage,
    centerUserId && !dashboard.data ? dashboard.refresh : undefined,
  );

  useEffect(() => {
    let active = true;
    if (!mock) {
      void authApi.capabilities().then(
        (result) => {
          if (active) setMode(result.mode);
        },
        () => {
          if (active) setMode((current) => current ?? "demo");
        },
      );
    }
    void api
      .me()
      .then(
        (user) => {
          if (active) {
            setMe(user);
            if ("kind" in user && user.kind === "student") setMode("student");
          }
        },
        () => {},
      )
      .finally(() => {
        if (active) setRestoring(false);
      });
    return () => {
      active = false;
    };
  }, [mock]);

  /** 切换页面，按需替换当前历史记录。 */
  const navigate: Navigate = (href, notice, replace = false) =>
    move(href, notice, replace ? "replace" : "push");

  /** 切换演示身份并清理上一个身份的提示。 */
  async function switchPersona(next: Persona) {
    if (switchingRef.current || next === me?.persona) return;
    cancelPendingCenter();
    switchingRef.current = true;
    setSwitching(true);
    try {
      setMe(await api.session(next));
      setLocation((current) => ({ ...current, notice: undefined }));
      showToast("已切换演示身份", "success");
    } catch (error) {
      showToast(describeError(error), "error");
    } finally {
      switchingRef.current = false;
      setSwitching(false);
    }
  }

  const props = { me, navigate };
  const sessionPage = ["profile", "resume", "center"].includes(page);
  const adminPage = page === "admin";
  const discoveryPage = page === "people" || page === "teams";
  const loading =
    switching ||
    ((restoring || mode === null) &&
      (sessionPage || discoveryPage || adminPage || Boolean(accountPage)));
  const requiresLogin = mode === "student" && sessionPage && !me;
  const loginHref =
    sessionPage || discoveryPage || accountPage === "security"
      ? `/login?returnTo=${encodeURIComponent(location.href)}`
      : "/login";
  const loginToParticipate =
    mode === "student" && !me ? () => navigate(loginHref) : undefined;

  function loseAdminAccess() {
    if (!hasAdminAccess(me)) return;
    const userId = me.userId;
    setMe({ ...me, isAdmin: false });
    void api.me().then(
      (user) =>
        setMe((current) => (current?.userId === userId ? user : current)),
      () => setMe((current) => (current?.userId === userId ? null : current)),
    );
  }

  if (path === "/rhythm") {
    return (
      <>
        <Suspense
          fallback={
            <main className="workspace" aria-busy="true">
              {t.loading}
            </main>
          }
        >
          <RhythmGame exit={() => move("/")} />
        </Suspense>
        <ActionToaster />
      </>
    );
  }

  return (
    <>
      <AppHeader
        page={page}
        mode={mode}
        me={me}
        restoring={restoring}
        switching={switching}
        move={move}
        switchPersona={switchPersona}
        loginHref={loginHref}
      />
      <div className="page-viewport">
        <main
          className={page === "welcome" ? "welcome-page" : "workspace"}
          aria-busy={loading}
        >
          {loading ? (
            <LoadingStatus />
          ) : mode === "off" && (discoveryPage || sessionPage) ? (
            <Heading title="当前环境未开放组队服务" />
          ) : accountPage && mode !== "student" ? (
            <Heading title="当前环境未开放账号入口" />
          ) : requiresLogin ? (
            <>
              <Heading title={t.center} />
              <Button onClick={() => navigate(loginHref)}>前往登录</Button>
            </>
          ) : (
            <Fragment key={`${me?.userId ?? ""}:${page}`}>
              {accountPage && (
                <Suspense fallback={<LoadingStatus />}>
                  <AuthPages
                    page={accountPage}
                    me={me}
                    setMe={(user) => {
                      if (
                        user &&
                        user.userId === me?.userId &&
                        user.avatarId !== me.avatarId
                      ) {
                        discovery.invalidateProfiles();
                        discovery.invalidateRecruitments();
                        void dashboard.refresh(true);
                      }
                      setMe(user);
                      if (user && "kind" in user && user.kind === "student")
                        setMode("student");
                    }}
                    navigate={navigate}
                  />
                </Suspense>
              )}
              {adminPage &&
                (mode !== "student" ? (
                  <Heading title="当前环境未开放管理后台" />
                ) : !me ? (
                  <Suspense fallback={<LoadingStatus />}>
                    <AuthPages
                      page="admin-login"
                      me={null}
                      setMe={setMe}
                      navigate={navigate}
                    />
                  </Suspense>
                ) : hasAdminAccess(me) ? (
                  <Suspense fallback={<LoadingStatus />}>
                    <AdminPage
                      me={me}
                      navigate={navigate}
                      onAccessLost={loseAdminAccess}
                      onChange={() => {
                        discovery.invalidateProfiles();
                        discovery.invalidateRecruitments();
                        if (dashboard.data) void dashboard.refresh(true);
                      }}
                    />
                  </Suspense>
                ) : (
                  <>
                    <Heading title="管理后台" />
                    <p>当前账号没有管理后台权限。</p>
                    <Button onClick={() => navigate("/center/security")}>
                      前往账号安全
                    </Button>
                  </>
                ))}
              {page === "welcome" && (
                <WelcomePage navigate={navigate} discovery={discovery} />
              )}
              {page === "about" && <AboutPage navigate={navigate} />}
              {page === "competition" && competitionPageId && (
                <CompetitionPage id={competitionPageId} navigate={navigate} />
              )}
              {page === "resume" && <ResumePage {...props} />}
              {page === "teams" && (
                <TeamsPage
                  {...props}
                  competitionId={competitionId}
                  discovery={discovery}
                  loginToParticipate={loginToParticipate}
                />
              )}
              {page === "people" && (
                <PeoplePage
                  me={me}
                  unfiltered={discovery.profiles}
                  loginToParticipate={loginToParticipate}
                />
              )}
              {page === "center" && (
                <CenterPage
                  {...props}
                  dashboard={dashboard}
                  arrival={location.notice}
                  invalidateProfiles={discovery.invalidateProfiles}
                  invalidateRecruitments={discovery.invalidateRecruitments}
                />
              )}
              {page === "profile" && (
                <EditProfilePage
                  {...props}
                  updateMe={setMe}
                  refreshCenter={() => {
                    discovery.invalidateProfiles();
                    discovery.invalidateRecruitments();
                    return dashboard.refresh(true);
                  }}
                />
              )}
            </Fragment>
          )}
        </main>
      </div>
      <ActionToaster />
    </>
  );
}
