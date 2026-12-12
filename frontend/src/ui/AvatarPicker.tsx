import { useId, useState } from "react";
import type { AvatarId, AvatarPack } from "@winkfold/avatars";
import avatarCatalog from "@winkfold/avatars/catalog";
import { UserAvatar } from "./UserAvatar";
import "./avatar-picker.css";

const packs: ReadonlyArray<{ id: AvatarPack; label: string }> = [
  { id: "bloom", label: "Bloom" },
  { id: "doodles", label: "Doodles" },
  { id: "blocks", label: "Blocks" },
  { id: "profiles", label: "Profiles" },
  { id: "stamps", label: "Stamps" },
  { id: "pixels", label: "Pixels" },
];
// 使用独立的目录数据，避免绘图分包加载失败时阻止账号页打开。
const catalog = avatarCatalog as readonly {
  id: AvatarId;
  pack: AvatarPack;
  name: string;
}[];

/** 提供可按风格浏览的本地头像目录并记录选中的头像。 */
export function AvatarPicker({
  value,
  onChange,
  required = false,
  disabled = false,
}: {
  value: string;
  onChange: (avatarId: AvatarId) => void;
  required?: boolean;
  disabled?: boolean;
}) {
  const groupId = useId();
  const [pack, setPack] = useState<AvatarPack>();
  const selected = catalog.find((avatar) => avatar.id === value);
  const activePack = pack ?? selected?.pack ?? "bloom";
  const options = catalog.filter((avatar) => avatar.pack === activePack);

  return (
    <fieldset
      className="avatar-picker"
      aria-label="选择头像"
      disabled={disabled}
    >
      <div className="avatar-picker-packs" role="group" aria-label="头像风格">
        {packs.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            lang="en"
            aria-pressed={activePack === id}
            onClick={() => {
              if (id !== activePack) setPack(id);
            }}
          >
            {label}
          </button>
        ))}
      </div>
      <div
        key={activePack}
        className="avatar-picker-options"
        data-pack-transition={pack ? "" : undefined}
      >
        {options.map((avatar, index) => (
          <label className="avatar-picker-option" key={avatar.id}>
            <input
              type="radio"
              name={groupId}
              value={avatar.id}
              checked={value === avatar.id}
              required={required && !selected && index === 0}
              aria-label={avatar.name}
              lang="en"
              onChange={() => onChange(avatar.id)}
            />
            <span title={avatar.name}>
              <UserAvatar avatarId={avatar.id} />
            </span>
          </label>
        ))}
      </div>
      <div className="avatar-picker-selection" aria-live="polite">
        {selected && (
          <div className="avatar-picker-preview">
            <span className="avatar-picker-preview-art" key={selected.id}>
              <UserAvatar avatarId={selected.id} size={28} />
            </span>
            <span>
              已选头像 <strong lang="en">{selected.name}</strong>
            </span>
          </div>
        )}
      </div>
    </fieldset>
  );
}
