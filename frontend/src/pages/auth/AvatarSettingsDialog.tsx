import { useState } from "react";
import { resolveBloomAvatar } from "@winkfold/avatars/bloom";
import { authApi, type Me, type Schemas } from "../../api/client";
import { copy } from "../../copy";
import { AvatarPicker } from "../../ui/AvatarPicker";
import { Button } from "../../ui/Button";
import { Dialog, useAction } from "../shared";

/** 使用头像图库更换当前账号的头像。 */
export default function AvatarSettingsDialog({
  me,
  onSaved,
  close,
}: {
  me: Me;
  onSaved: (user: Schemas["StudentSessionUser"]) => void;
  close: () => void;
}) {
  const [avatarId, setAvatarId] = useState(
    () =>
      (me.avatarId ??
        resolveBloomAvatar({ name: me.userId }).id) as Schemas["AvatarId"],
  );
  const { run, busy } = useAction();
  const unchanged = avatarId === me.avatarId;

  /** 保存选中的头像后更新会话并播放弹窗退场。 */
  function save(dismiss: () => void) {
    if (unchanged) return;
    void run(
      () => authApi.chooseAvatar({ avatarId }),
      (user) => {
        onSaved(user);
        dismiss();
      },
      { success: "头像已更新" },
    );
  }

  return (
    <Dialog title="更换头像" closeLabel={copy.close} close={close} busy={busy}>
      {(dismiss) => (
        <form
          className="auth-form avatar-picker-form"
          onSubmit={(event) => {
            event.preventDefault();
            save(dismiss);
          }}
        >
          <AvatarPicker
            value={avatarId}
            onChange={setAvatarId}
            required
            disabled={busy}
          />
          <div className="auth-actions">
            <Button type="submit" disabled={busy || unchanged}>
              {busy ? "保存中…" : "保存头像"}
            </Button>
          </div>
        </form>
      )}
    </Dialog>
  );
}
