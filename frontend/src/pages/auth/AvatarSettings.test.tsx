import {
  cleanup,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import App from "../../App";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  window.history.replaceState(null, "", "/");
});

it("lets a signed-in student preview, cancel, and save a new avatar from account settings", async () => {
  HTMLDialogElement.prototype.showModal ??= function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close ??= function () {
    this.open = false;
  };
  const student = {
    userId: "avatar-settings",
    nickname: "测试同学",
    kind: "student",
    avatarId: "bloom/giddy",
  };
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    if (url.endsWith("/auth/capabilities"))
      return Response.json({ mode: "student" });
    if (url.endsWith("/auth/avatar")) {
      student.avatarId = JSON.parse(String(init?.body)).avatarId;
      return Response.json(student);
    }
    if (url.endsWith("/me")) return Response.json(student);
    if (url.endsWith("/me/profile"))
      return Response.json({ error: { code: "not_found" } }, { status: 404 });
    return Response.json({ items: [] });
  });
  vi.stubGlobal("fetch", fetchMock);
  vi.stubGlobal("scrollTo", vi.fn());
  window.history.replaceState(null, "", "/center/security");
  render(<App />);
  const user = userEvent.setup();
  const opener = await screen.findByRole("button", { name: "更换头像" });
  const account = screen.getByRole("button", { name: "测试同学，账号安全" });
  await user.click(opener);
  const dialog = screen.getByRole("dialog", { name: "更换头像" });
  expect(within(dialog).getByRole("radio", { name: "Giddy" })).toBeChecked();
  expect(
    within(dialog).getByRole("button", { name: "保存头像" }),
  ).toBeDisabled();
  await user.click(within(dialog).getByRole("radio", { name: "Peeking" }));
  await user.click(within(dialog).getByRole("button", { name: "关闭" }));
  expect(opener).toHaveFocus();
  expect(account.querySelector("svg")).toHaveAttribute(
    "data-wf-id",
    "bloom/giddy",
  );
  expect(fetchMock).not.toHaveBeenCalledWith(
    "/api/v1/auth/avatar",
    expect.anything(),
  );

  await user.click(opener);
  const picker = within(screen.getByRole("dialog", { name: "更换头像" }));
  await user.click(picker.getByRole("radio", { name: "Peeking" }));
  await user.click(picker.getByRole("button", { name: "保存头像" }));
  expect(fetchMock).toHaveBeenCalledWith(
    "/api/v1/auth/avatar",
    expect.objectContaining({
      method: "PUT",
      body: JSON.stringify({ avatarId: "bloom/peeking" }),
    }),
  );
  await waitFor(() => {
    expect(account.querySelector("svg")).toHaveAttribute(
      "data-wf-id",
      "bloom/peeking",
    );
    expect(screen.queryByRole("dialog", { name: "更换头像" })).toBeNull();
  });
  await user.click(opener);
  expect(
    within(screen.getByRole("dialog", { name: "更换头像" })).getByRole(
      "radio",
      {
        name: "Peeking",
      },
    ),
  ).toBeChecked();
});
