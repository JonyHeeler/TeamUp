import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import type { Notice } from "../pageTypes";

type Location = { href: string; notice?: Notice };
type HistoryAction = "push" | "replace" | "pop";

const primaryPages = ["/", "/teams", "/people", "/center"];

/** 读取当前地址的路径和查询参数。 */
const browserLocation = () => window.location.pathname + window.location.search;
/** 提取地址中用于判断页面归属的路径。 */
const pathname = (href: string) => href.split("?")[0];

/** 返回页面的导航顺序，用于决定过渡方向。 */
function routeOrder(path: string) {
  const tab = primaryPages.indexOf(path);
  if (tab >= 0) return tab;
  if (path.startsWith("/center") || path === "/teams/new")
    return path === "/teams/new" ? 3 : 3.5;
  if (path === "/about" || path.startsWith("/competitions/")) return 0.5;
  return 0;
}

/** 同步浏览器历史、路由过渡和页面焦点。 */
export function usePageNavigation(switching: boolean) {
  const [location, setLocation] = useState<Location>(() => ({
    href: browserLocation(),
  }));
  const current = useRef(location.href);
  const entrance = useRef<Animation | null>(null);
  const pendingEntrance = useRef<{ offset: number; duration: number }>(null);
  const focusHeading = useRef(false);
  const scrollToTop = useRef(false);
  const path = pathname(location.href);

  const move = useCallback(
    (href: string, notice?: Notice, action: HistoryAction = "push") => {
      entrance.current?.cancel();
      entrance.current = null;

      const previous = pathname(current.current);
      const next = pathname(href);
      const changedPage = previous !== next;
      const primarySwitch =
        primaryPages.includes(previous) && primaryPages.includes(next);
      const distance = primarySwitch ? 48 : 8;
      pendingEntrance.current = changedPage
        ? {
            offset:
              routeOrder(next) < routeOrder(previous) ? -distance : distance,
            duration: primarySwitch ? 220 : 160,
          }
        : null;
      if (action !== "pop" && href !== current.current) {
        window.history[action === "replace" ? "replaceState" : "pushState"](
          null,
          "",
          href,
        );
      }
      current.current = href;
      focusHeading.current = changedPage;
      scrollToTop.current = changedPage && action !== "pop";
      setLocation((latest) =>
        latest.href === href && latest.notice === notice
          ? latest
          : { href, notice },
      );
    },
    [],
  );

  useLayoutEffect(() => {
    if (scrollToTop.current) window.scrollTo({ top: 0, behavior: "instant" });
    scrollToTop.current = false;
  }, [location.href]);

  useLayoutEffect(() => {
    if (!focusHeading.current || switching) return;

    /** 内容就绪时播放入场并聚焦标题，保持滚动位置。 */
    const enterPage = () => {
      const main = document.querySelector("main");
      const title = main?.querySelector<HTMLElement>("h1");
      if (!main || !title) return false;
      focusHeading.current = false;
      const transition = pendingEntrance.current;
      pendingEntrance.current = null;
      if (transition && main.animate) {
        const reduce = window.matchMedia?.(
          "(prefers-reduced-motion: reduce)",
        ).matches;
        entrance.current = main.animate(
          reduce
            ? [{ opacity: 0.65 }, { opacity: 1 }]
            : [
                { transform: `translateX(${transition.offset}px)` },
                { transform: "none" },
              ],
          {
            duration: reduce ? 80 : transition.duration,
            easing: "cubic-bezier(0.23, 1, 0.32, 1)",
          },
        );
      }
      title.focus({ preventScroll: true });
      return true;
    };

    if (enterPage()) return;
    // 等异步页面替换加载占位后，再对实际内容播放过渡。
    const observer = new MutationObserver(() => {
      if (enterPage()) observer.disconnect();
    });
    observer.observe(document.getElementById("root") ?? document.body, {
      childList: true,
      subtree: true,
    });
    return () => observer.disconnect();
  }, [path, switching]);

  useEffect(() => {
    /** 将前进与后退操作同步到应用路由。 */
    const onPop = () => move(browserLocation(), undefined, "pop");
    window.addEventListener("popstate", onPop);
    return () => {
      window.removeEventListener("popstate", onPop);
      entrance.current?.cancel();
    };
  }, [move]);

  return { location, setLocation, move };
}
