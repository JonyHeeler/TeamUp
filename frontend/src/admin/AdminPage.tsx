import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError } from "../api/http";
import type { Me } from "../api/types";
import type { Navigate } from "../pageTypes";
import { describeError } from "../pages/useRequest";
import { Button } from "../ui/Button";
import { showToast } from "../ui/ActionToast";
import {
  adminApi,
  type AdminOverview,
  type AdminRow,
  type AdminSection,
} from "./adminApi";
import { adminTime, queues, rowDisplay } from "./adminData";
import { AdminRecordDialog } from "./AdminRecordDialog";
import "./admin.css";

const pageSize = 20;
const counts = new Intl.NumberFormat("zh-CN");

/** 读取当前后台视图的数据，忽略过期结果。 */
function useAdminResource<T>(
  load: () => Promise<T>,
  accessError: (error: unknown) => boolean,
) {
  const [result, setResult] = useState<{
    load: typeof load;
    data?: T;
    error?: string;
  }>();
  useEffect(() => {
    let active = true;
    void load().then(
      (data) => {
        if (active) setResult({ load, data });
      },
      (error: unknown) => {
        if (active && !accessError(error))
          setResult({ load, error: describeError(error) });
      },
    );
    return () => {
      active = false;
    };
  }, [load, accessError]);
  return result?.load === load ? result : undefined;
}

/** 汇总平台数据并提供筛选入口。 */
function AdminSummary({
  data,
  open,
}: {
  data: AdminOverview;
  open: (section: AdminSection, status?: string) => void;
}) {
  return (
    <div className="admin-summary">
      <div className="admin-summary-links">
        <button type="button" onClick={() => open("accounts")}>
          <span>注册账号</span>
          <strong>{counts.format(data.accounts)}</strong>
        </button>
        <button
          type="button"
          onClick={() => open("accounts", "unverified")}
          data-attention={data.unverifiedAccounts > 0}
        >
          <span>待核验账号</span>
          <strong>{counts.format(data.unverifiedAccounts)}</strong>
        </button>
        <button type="button" onClick={() => open("profiles", "public")}>
          <span>公开名片</span>
          <strong>{counts.format(data.publicProfiles)}</strong>
        </button>
        <button type="button" onClick={() => open("recruitments", "public")}>
          <span>公开招募</span>
          <strong>{counts.format(data.publicRecruitments)}</strong>
        </button>
      </div>
      <div className="admin-intents">
        <h2>组队意向</h2>
        <dl>
          <div>
            <dt>待回应</dt>
            <dd>{counts.format(data.pendingIntents)}</dd>
          </div>
          <div>
            <dt>已同意</dt>
            <dd>{counts.format(data.acceptedIntents)}</dd>
          </div>
          <div>
            <dt>已婉拒</dt>
            <dd>{counts.format(data.declinedIntents)}</dd>
          </div>
        </dl>
      </div>
    </div>
  );
}

/** 管理概览、审核队列和详情入口。 */
export default function AdminPage({
  navigate,
  onAccessLost,
  onChange,
}: {
  me: Me;
  navigate: Navigate;
  onAccessLost: () => void;
  onChange: () => void;
}) {
  const [section, setSection] = useState<AdminSection>("accounts");
  const [q, setQ] = useState("");
  const [input, setInput] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [revision, setRevision] = useState(0);
  const [selected, setSelected] = useState<AdminRow>();
  const [accessDenied, setAccessDenied] = useState(false);
  const accessLost = useRef(false);
  const selectedWasChanged = useRef(false);
  const queueTitle = useRef<HTMLHeadingElement>(null);
  const focusQueue = useRef(false);
  const accessCallback = useRef(onAccessLost);

  useEffect(() => {
    accessCallback.current = onAccessLost;
  }, [onAccessLost]);
  const accessError = useCallback((error: unknown) => {
    if (
      !(error instanceof ApiError) ||
      !["unauthorized", "admin_required"].includes(error.code ?? "")
    )
      return false;
    if (!accessLost.current) {
      accessLost.current = true;
      setAccessDenied(true);
      showToast(
        error.code === "unauthorized"
          ? "登录已过期，请重新登录。"
          : "当前账号的管理员权限已失效。",
        "error",
      );
      accessCallback.current();
    }
    return true;
  }, []);

  const loadOverview = useCallback(() => adminApi.overview(), [revision]);
  const loadList = useCallback(
    () => adminApi.list(section, q, status, page),
    [section, q, status, page, revision],
  );
  const overview = useAdminResource(loadOverview, accessError);
  const list = useAdminResource(loadList, accessError);
  const pageCount = Math.max(1, Math.ceil((list?.data?.total ?? 0) / pageSize));
  const query = queues[section];

  useEffect(() => {
    if (list?.data && page > pageCount) setPage(pageCount);
  }, [list, page, pageCount]);
  useEffect(() => {
    if (focusQueue.current) {
      queueTitle.current?.focus();
      focusQueue.current = false;
    }
  });

  function open(section: AdminSection, status = "", focus = true) {
    focusQueue.current = focus;
    setSection(section);
    setInput("");
    setQ("");
    setStatus(status);
    setPage(1);
    if (focus) queueTitle.current?.focus();
  }

  function refresh() {
    setRevision((value) => value + 1);
  }

  if (accessDenied) return null;

  return (
    <div className="admin-page">
      <header className="admin-heading">
        <h1 tabIndex={-1}>管理后台</h1>
        <button
          type="button"
          className="admin-quiet"
          onClick={() => navigate("/center")}
        >
          返回个人中心
        </button>
      </header>
      <section aria-label="平台概况" aria-busy={!overview}>
        {overview?.data ? (
          <AdminSummary data={overview.data} open={open} />
        ) : (
          <div className="admin-summary-placeholder">
            <p role={overview?.error ? "alert" : "status"}>
              {overview?.error ?? "正在加载平台概况…"}
            </p>
            {overview?.error && (
              <button type="button" className="admin-quiet" onClick={refresh}>
                重新加载
              </button>
            )}
          </div>
        )}
      </section>

      <div className="admin-desk">
        <nav className="admin-nav" aria-label="管理功能">
          {(Object.keys(queues) as AdminSection[]).map((key) => (
            <button
              type="button"
              key={key}
              aria-current={section === key ? "true" : undefined}
              onClick={() => open(key, "", false)}
            >
              {queues[key].label}
              <span className="chevron" aria-hidden="true" />
            </button>
          ))}
        </nav>

        <section className="admin-queue" aria-labelledby="admin-queue-title">
          <div className="admin-queue-heading">
            <h2 id="admin-queue-title" ref={queueTitle} tabIndex={-1}>
              {query.label}
            </h2>
            {list?.data && (
              <span role="status">共 {counts.format(list.data.total)} 条</span>
            )}
          </div>
          {section !== "audit" && (
            <form
              className="admin-search"
              onSubmit={(event) => {
                event.preventDefault();
                setQ(input.trim());
                setPage(1);
              }}
            >
              <label className="admin-search-keyword">
                <span>搜索</span>
                <input
                  type="search"
                  value={input}
                  maxLength={120}
                  placeholder={query.search}
                  onChange={(event) => setInput(event.target.value)}
                />
              </label>
              <label>
                <span>状态</span>
                <select
                  value={status}
                  onChange={(event) => {
                    setStatus(event.target.value);
                    setPage(1);
                  }}
                >
                  <option value="">全部状态</option>
                  {Object.entries(query.filters).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <Button type="submit">搜索</Button>
              {(q || input || status) && (
                <button
                  type="button"
                  className="admin-quiet"
                  onClick={() => open(section, "", false)}
                >
                  清除筛选
                </button>
              )}
            </form>
          )}
          <div aria-busy={!list}>
            {list?.data && list.data.items.length > 0 ? (
              <ul className="admin-rows">
                {list.data.items.map((row) => {
                  const detail = rowDisplay(row);
                  return (
                    <li key={detail.id}>
                      <div className="admin-row-main">
                        <strong>{detail.title}</strong>
                        <span>{detail.context}</span>
                      </div>
                      {"action" in row ? (
                        <>
                          <div className="admin-audit-meta">
                            <span>
                              {row.actorNickname || "命令行"}
                              {row.actorStudentId && ` · ${row.actorStudentId}`}
                            </span>
                            <time dateTime={row.createdAt}>
                              {adminTime(row.createdAt)}
                            </time>
                          </div>
                          {row.reason && (
                            <p className="admin-audit-reason">{row.reason}</p>
                          )}
                        </>
                      ) : (
                        <>
                          <span className="admin-badge" data-tone={detail.tone}>
                            {detail.badge}
                          </span>
                          <button
                            type="button"
                            className="admin-quiet admin-detail-link"
                            aria-label={`查看 ${detail.title}`}
                            onClick={() => {
                              selectedWasChanged.current = false;
                              setSelected(row);
                            }}
                          >
                            查看详情
                            <span className="chevron" aria-hidden="true" />
                          </button>
                        </>
                      )}
                    </li>
                  );
                })}
              </ul>
            ) : (
              <div className="admin-empty">
                <p role={list?.error ? "alert" : "status"}>
                  {list?.error ??
                    (!list
                      ? "正在加载记录…"
                      : q || status
                        ? "没有符合筛选条件的记录。"
                        : "这里还没有记录。")}
                </p>
                {list?.error && (
                  <button
                    type="button"
                    className="admin-quiet"
                    onClick={refresh}
                  >
                    重新加载
                  </button>
                )}
              </div>
            )}
          </div>
          {pageCount > 1 && (
            <nav className="admin-pagination" aria-label="记录分页">
              <button
                type="button"
                className="admin-quiet"
                disabled={page <= 1}
                onClick={() => setPage(page - 1)}
              >
                上一页
              </button>
              <span>
                第 {page} / {pageCount} 页
              </span>
              <button
                type="button"
                className="admin-quiet"
                disabled={page >= pageCount}
                onClick={() => setPage(page + 1)}
              >
                下一页
              </button>
            </nav>
          )}
        </section>
      </div>

      {selected && !("action" in selected) && (
        <AdminRecordDialog
          row={selected}
          close={() => {
            focusQueue.current = selectedWasChanged.current;
            setSelected(undefined);
          }}
          accessError={accessError}
          changed={() => {
            selectedWasChanged.current = true;
            refresh();
            onChange();
          }}
        />
      )}
    </div>
  );
}
