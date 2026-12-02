import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { describeError } from "../pages/useRequest";
import { Tags } from "../SkillFields";
import { showToast } from "../ui/ActionToast";
import { Button } from "../ui/Button";
import { Dialog } from "../ui/Dialog";
import { adminApi, type AccountAction, type AdminRow } from "./adminApi";
import { accountActions, adminTime, rowDisplay } from "./adminData";

type RecordRow = Exclude<AdminRow, { action: string }>;

type Operation = {
  label: string;
  effect: string;
  urgent?: boolean;
  run: (reason: string) => Promise<string | null | void>;
};

/** 根据记录类型和状态生成可执行的管理操作。 */
function availableActions(row: RecordRow): Operation[] {
  if ("verifiedAt" in row) {
    if (row.isAdmin) return [];
    const actions: AccountAction[] = [];
    if (!row.verifiedAt && row.status === "active") actions.push("verify");
    actions.push(row.status === "suspended" ? "restore" : "suspend");
    if (row.status === "active") actions.push("reset_password");
    return actions.map((action) => ({
      ...accountActions[action],
      urgent: action === "suspend" || action === "reset_password",
      run: async (reason) =>
        (await adminApi.account(row.userId, action, reason)).temporaryPassword,
    }));
  }
  const profile = "listed" in row;
  const hidden = !row.moderationHidden;
  const content = profile ? "名片" : "招募";
  return [
    {
      label: `${hidden ? "隐藏" : "恢复"}${content}`,
      effect: hidden
        ? `将这条${content}从公开页面移除，作者仍可查看和编辑。`
        : `允许按作者的设置重新公开这条${content}。`,
      urgent: hidden,
      run: async (reason) => {
        await adminApi.moderate(
          profile ? "profiles" : "recruitments",
          profile ? row.userId : row.id,
          hidden,
          reason,
        );
      },
    },
  ];
}

/** 展示 API 返回的审核资料。 */
function RecordPreview({ row }: { row: RecordRow }) {
  if ("verifiedAt" in row) {
    return (
      <dl className="admin-record-data">
        <div>
          <dt>学号</dt>
          <dd>{row.studentId}</dd>
        </div>
        <div>
          <dt>账号状态</dt>
          <dd>{row.status === "active" ? "正常" : "已停用"}</dd>
        </div>
        <div>
          <dt>身份核验</dt>
          <dd>{row.verifiedAt ? adminTime(row.verifiedAt) : "待核验"}</dd>
        </div>
        <div>
          <dt>角色</dt>
          <dd>{row.isAdmin ? "管理员" : "学生"}</dd>
        </div>
      </dl>
    );
  }
  if ("listed" in row) {
    return (
      <>
        <dl className="admin-record-data">
          <div>
            <dt>学号</dt>
            <dd>{row.studentId}</dd>
          </div>
          <div>
            <dt>作者公开设置</dt>
            <dd>{row.listed ? "公开" : "未公开"}</dd>
          </div>
          {!row.accountActive && (
            <div>
              <dt>账号状态</dt>
              <dd>已停用</dd>
            </div>
          )}
        </dl>
        <Tags skills={row.skills} custom={row.customSkills} />
        {row.contribution && (
          <div className="admin-record-text">
            <h3>可承担的任务</h3>
            <p>{row.contribution}</p>
          </div>
        )}
        {row.experience && (
          <div className="admin-record-text">
            <h3>公开经历</h3>
            <p>{row.experience}</p>
          </div>
        )}
        {!row.skills.length &&
          !row.customSkills.length &&
          !row.contribution &&
          !row.experience && <p>暂无可预览的公开名片内容。</p>}
      </>
    );
  }
  return (
    <>
      <dl className="admin-record-data">
        <div>
          <dt>比赛</dt>
          <dd>{row.competition}</dd>
        </div>
        <div>
          <dt>队号</dt>
          <dd>{row.teamNumber}</dd>
        </div>
        <div>
          <dt>队长</dt>
          <dd>{row.ownerNickname}</dd>
        </div>
        <div>
          <dt>作者发布设置</dt>
          <dd>{row.isPublished ? "发布" : "未发布"}</dd>
        </div>
        {row.openings && (
          <div>
            <dt>招募人数</dt>
            <dd>{row.openings}</dd>
          </div>
        )}
        {!row.accountActive && (
          <div>
            <dt>队长账号</dt>
            <dd>已停用</dd>
          </div>
        )}
        {!row.publishedCompetition && (
          <div>
            <dt>比赛状态</dt>
            <dd>已下架</dd>
          </div>
        )}
      </dl>
      {row.background && (
        <div className="admin-record-text">
          <h3>招募说明</h3>
          <p>{row.background}</p>
        </div>
      )}
      {row.requirements.length > 0 && (
        <div className="admin-record-text">
          <h3>招募要求</h3>
          <ul className="admin-requirements">
            {row.requirements.map((requirement, index) => (
              <li key={index}>
                <Tags skills={requirement.skills ?? []} />
                {requirement.expectation && <p>{requirement.expectation}</p>}
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}

/** 展示审核详情并提交需要确认的操作。 */
export function AdminRecordDialog({
  row,
  close,
  changed,
  accessError,
}: {
  row: RecordRow;
  close: () => void;
  changed: () => void;
  accessError: (error: unknown) => boolean;
}) {
  const [operation, setOperation] = useState<Operation>();
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [temporaryPassword, setTemporaryPassword] = useState("");
  const [copyMessage, setCopyMessage] = useState("");
  const passwordField = useRef<HTMLInputElement>(null);
  const reasonField = useRef<HTMLTextAreaElement>(null);
  const reasonId = useId();
  const running = useRef(false);
  const mounted = useRef(false);
  const detail = rowDisplay(row);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  useEffect(() => {
    if (temporaryPassword) passwordField.current?.focus();
    else if (operation) reasonField.current?.focus();
  }, [operation, temporaryPassword]);

  async function submit(event: FormEvent, dismiss: () => void) {
    event.preventDefault();
    if (!operation || !reason.trim() || running.current) return;
    running.current = true;
    setBusy(true);
    setError("");
    try {
      const password = await operation.run(reason.trim());
      if (!mounted.current) return;
      changed();
      if (password) {
        setReason("");
        setOperation(undefined);
        setTemporaryPassword(password);
      } else {
        showToast(`已完成：${operation.label}`, "success");
        dismiss();
      }
    } catch (error) {
      if (mounted.current && !accessError(error))
        setError(describeError(error));
    } finally {
      running.current = false;
      if (mounted.current) setBusy(false);
    }
  }

  async function copyPassword() {
    try {
      await navigator.clipboard.writeText(temporaryPassword);
      setCopyMessage("已复制到剪贴板。");
    } catch {
      passwordField.current?.select();
      setCopyMessage("请手动复制已选中的临时密码。");
    }
  }

  return (
    <Dialog
      title={
        temporaryPassword ? "临时密码" : (operation?.label ?? detail.title)
      }
      close={close}
      closeLabel="关闭"
      busy={busy}
      className="admin-dialog"
    >
      {(dismiss) =>
        temporaryPassword ? (
          <div className="admin-dialog-stack">
            <p>临时密码仅在此处显示一次。请通过可信渠道交给 {detail.title}。</p>
            <label className="admin-secret">
              <span>临时密码</span>
              <input
                ref={passwordField}
                readOnly
                value={temporaryPassword}
                autoComplete="off"
                spellCheck={false}
              />
            </label>
            <p className="admin-copy-message" role="status">
              {copyMessage}
            </p>
            <div className="admin-dialog-actions">
              <button type="button" className="admin-quiet" onClick={dismiss}>
                关闭
              </button>
              <Button type="button" onClick={copyPassword}>
                复制密码
              </Button>
            </div>
          </div>
        ) : operation ? (
          <form
            className="admin-dialog-stack"
            onSubmit={(event) => void submit(event, dismiss)}
          >
            <p>
              <strong>{detail.title}</strong> · {detail.context}
            </p>
            <p>{operation.effect}</p>
            <div className="admin-reason">
              <label htmlFor={reasonId}>操作原因</label>
              <textarea
                id={reasonId}
                ref={reasonField}
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                required
                rows={3}
                maxLength={250}
                disabled={busy}
                aria-describedby={`${reasonId}-hint`}
              />
              <small id={`${reasonId}-hint`}>
                原因将保存在操作记录中。请勿填写密码和联系方式。
              </small>
            </div>
            {error && (
              <p role="alert" className="admin-form-error">
                {error}
              </p>
            )}
            <div className="admin-dialog-actions">
              <button
                type="button"
                className="admin-quiet"
                disabled={busy}
                onClick={() => {
                  setOperation(undefined);
                  setReason("");
                  setError("");
                }}
              >
                返回详情
              </button>
              <Button
                type="submit"
                disabled={busy || !reason.trim()}
                tone={operation.urgent ? "urgent" : "blue"}
              >
                {busy ? "正在处理…" : `确认${operation.label}`}
              </Button>
            </div>
          </form>
        ) : (
          <div className="admin-dialog-stack">
            <span className="admin-badge" data-tone={detail.tone}>
              {detail.badge}
            </span>
            <RecordPreview row={row} />
            <div className="admin-dialog-actions">
              {availableActions(row).map((action) => (
                <Button
                  key={action.label}
                  type="button"
                  tone={action.urgent ? "urgent" : "blue"}
                  onClick={() => setOperation(action)}
                >
                  {action.label}
                </Button>
              ))}
            </div>
          </div>
        )
      }
    </Dialog>
  );
}
