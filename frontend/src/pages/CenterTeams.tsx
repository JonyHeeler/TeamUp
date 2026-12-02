import { useState } from "react";
import { api, type OwnRecruitment, type RecruitmentInput } from "../api/client";
import { copy as t } from "../copy";
import RecruitmentEditor from "../recruitment/RecruitmentEditor";
import { Button } from "../ui/Button";
import { Dialog, Feedback, useAction, useResource } from "./shared";
import "./center-teams.css";

/** 管理当前用户创建的队伍和招募可见性。 */
export default function CenterTeams({
  userId,
  teams,
  loadError,
  onSaved,
}: {
  userId: string;
  teams: OwnRecruitment[];
  loadError?: string;
  onSaved: (team: OwnRecruitment) => void;
}) {
  const [editor, setEditor] = useState<OwnRecruitment | "create" | null>(null);
  const [visibility, setVisibility] = useState<OwnRecruitment | null>(null);
  const catalog = useResource(api.competitions, editor !== null);
  const { busy, clear, run } = useAction();

  /** 关闭管理弹窗并清除请求状态。 */
  function close() {
    clear();
    setEditor(null);
    setVisibility(null);
  }

  /** 将 API 确认的队伍写入列表并通知用户。 */
  function saveTeam(team: OwnRecruitment, dismiss: () => void) {
    if (editor) {
      try {
        localStorage.removeItem(
          `teamup:recruitment-draft:${userId}:${editor === "create" ? "new" : editor.id}`,
        );
      } catch {
        /* Storage may be unavailable. */
      }
    }
    onSaved(team);
    dismiss();
  }

  /** 根据表单模式创建或更新招募。 */
  function submit(draft: RecruitmentInput, dismiss: () => void) {
    if (!editor) return;
    const creating = editor === "create";
    void run(
      () =>
        creating
          ? api.createRecruitment(draft)
          : api.updateRecruitment(editor.id, draft),
      (team) => saveTeam(team, dismiss),
      { success: creating ? "招募已发布" : "招募已保存" },
    );
  }

  return (
    <section className="center-teams" aria-labelledby="center-teams-title">
      <header className="center-teams-heading">
        <h2 id="center-teams-title">我的队伍</h2>
        <Button
          onClick={() => {
            clear();
            setEditor("create");
          }}
        >
          <span aria-hidden="true">＋</span> {t.create}
        </Button>
      </header>
      {teams.length ? (
        <ul className="managed-teams">
          {teams.map((team) => (
            <li key={team.id}>
              <div className="managed-team-info">
                <h3>{team.teamName}</h3>
                <p>
                  {team.competition} · {team.openings && `${team.openings} · `}
                  {team.teamNumber}
                </p>
                <span
                  className={`status${team.isPublished && !team.moderationHidden ? " accepted" : ""}`}
                >
                  {team.moderationHidden
                    ? "管理员已隐藏"
                    : team.isPublished
                      ? "招募中"
                      : "已下架"}
                </span>
                {team.moderationHidden && (
                  <p>
                    解除隐藏后将按你的设置
                    {team.isPublished ? "上架" : "保持下架"}。
                  </p>
                )}
              </div>
              <div className="managed-team-actions">
                <Button
                  onClick={() => {
                    clear();
                    setEditor(team);
                  }}
                >
                  编辑招募
                </Button>
                <Button
                  onClick={() => {
                    clear();
                    setVisibility(team);
                  }}
                >
                  {team.moderationHidden
                    ? team.isPublished
                      ? "设为下架"
                      : "设为上架"
                    : team.isPublished
                      ? "下架"
                      : "重新上架"}
                </Button>
              </div>
            </li>
          ))}
        </ul>
      ) : loadError ? (
        <Feedback error={loadError} />
      ) : (
        <p className="empty">还没有发布队伍招募。</p>
      )}
      {editor && (
        <Dialog
          title={editor === "create" ? t.create : "编辑招募"}
          close={close}
          closeLabel={t.close}
          busy={busy}
        >
          {(dismiss) => (
            <>
              <Feedback error={catalog.error} />
              {editor !== "create" && editor.moderationHidden && (
                <p className="consent">
                  招募已被管理员隐藏。你仍可编辑并保存。
                </p>
              )}
              {catalog.data ? (
                <RecruitmentEditor
                  draftKey={`teamup:recruitment-draft:${userId}:${editor === "create" ? "new" : editor.id}`}
                  competitions={catalog.data.items}
                  initialTeam={editor === "create" ? undefined : editor}
                  busy={busy}
                  onPublish={(draft) => submit(draft, dismiss)}
                />
              ) : (
                !catalog.error && <p role="status">{t.loading}</p>
              )}
            </>
          )}
        </Dialog>
      )}
      {visibility && (
        <Dialog
          title={
            visibility.moderationHidden
              ? "修改招募公开设置"
              : visibility.isPublished
                ? "下架招募"
                : "重新上架招募"
          }
          close={close}
          closeLabel={t.close}
          busy={busy}
        >
          {(dismiss) => (
            <>
              <p>
                {visibility.moderationHidden
                  ? `招募当前已被管理员隐藏。解除隐藏后将${visibility.isPublished ? "保持下架" : "重新上架"}。`
                  : visibility.isPublished
                    ? "下架后，其他同学无法在找队伍中看到这条招募或发起新申请。已有击掌记录仍可查看和处理。"
                    : "重新上架后，这条招募会再次出现在找队伍。"}
              </p>
              <div className="dialog-actions">
                <Button type="button" disabled={busy} onClick={dismiss}>
                  取消
                </Button>
                <Button
                  disabled={busy}
                  tone={visibility.isPublished ? "urgent" : "blue"}
                  onClick={() =>
                    void run(
                      () =>
                        api.setRecruitmentVisibility(
                          visibility.id,
                          !visibility.isPublished,
                        ),
                      (team) => saveTeam(team, dismiss),
                      {
                        success: (team) =>
                          team.moderationHidden
                            ? "已保存招募公开设置"
                            : team.isPublished
                              ? "招募已上架"
                              : "招募已下架",
                      },
                    )
                  }
                >
                  {visibility.isPublished ? "确认下架" : "确认上架"}
                </Button>
              </div>
            </>
          )}
        </Dialog>
      )}
    </section>
  );
}
