import { useState } from "react";

/** 控制密码的显示与隐藏。 */
export default function PasswordField({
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
