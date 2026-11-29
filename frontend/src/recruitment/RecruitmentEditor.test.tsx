import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import RecruitmentEditor from "./RecruitmentEditor";
import { Dialog } from "../ui/Dialog";
import { spacing } from "../ui/spacing";

afterEach(() => {
  cleanup();
  localStorage.clear();
});

it("restores a recruitment draft after unmount and isolates other drafts", () => {
  const props = {
    competitions: [],
    busy: false,
    onPublish: vi.fn(),
    draftKey: "user-a:team",
  };
  const first = render(<RecruitmentEditor {...props} />);
  fireEvent.change(screen.getByLabelText("队伍名称"), {
    target: { value: "我的草稿" },
  });
  first.unmount();
  const second = render(<RecruitmentEditor {...props} />);
  expect(screen.getByLabelText("队伍名称")).toHaveValue("我的草稿");
  second.unmount();
  render(<RecruitmentEditor {...props} draftKey="user-b:team" />);
  expect(screen.getByLabelText("队伍名称")).toHaveValue("");
});

it("does not dismiss when a drag starts inside the dialog and ends on its backdrop", () => {
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
  const close = vi.fn();
  render(
    <Dialog title="编辑" closeLabel="关闭" close={close}>
      <textarea aria-label="输入" />
    </Dialog>,
  );
  fireEvent.pointerDown(screen.getByLabelText("输入"));
  fireEvent.click(screen.getByRole("dialog"));
  expect(close).not.toHaveBeenCalled();
});

it("adds display spacing without duplicating existing spaces", () => {
  expect(spacing("使用java和 SQL进行AI开发")).toBe(
    "使用 java 和 SQL 进行 AI 开发",
  );
});
