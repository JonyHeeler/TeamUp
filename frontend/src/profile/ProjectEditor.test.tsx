import { useState } from "react";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import ProjectEditor from "./ProjectEditor";

it("applies a new project order without losing fields and discards cancelled moves", async () => {
  function Editor() {
    const [projects, setProjects] = useState([
      { competition: "项目甲", role: "开发", award: "", description: "" },
      { competition: "项目乙", role: "设计", award: "", description: "" },
      { competition: "项目丙", role: "分析", award: "", description: "" },
    ]);
    return <ProjectEditor projects={projects} setProjects={setProjects} />;
  }

  const original = Object.getOwnPropertyDescriptor(
    HTMLDialogElement.prototype,
    "showModal",
  );
  Object.defineProperty(HTMLDialogElement.prototype, "showModal", {
    configurable: true,
    value: vi.fn(function (this: HTMLDialogElement) {
      this.open = true;
    }),
  });
  try {
    render(<Editor />);
    const user = userEvent.setup();
    const open = async () => {
      await user.click(screen.getByRole("button", { name: "调整项目顺序" }));
      const dialog = within(
        screen.getByRole("dialog", { name: "调整项目顺序" }),
      );
      dialog.getByRole("button", { name: "项目丙" }).focus();
      await user.keyboard("{ArrowUp}{ArrowUp}");
      return dialog;
    };
    const cancelled = await open();
    await user.click(cancelled.getByRole("button", { name: "取消" }));
    expect(
      within(screen.getByRole("group", { name: "项目 1" })).getByLabelText(
        "比赛名称",
      ),
    ).toHaveValue("项目甲");
    const applied = await open();
    await user.click(applied.getByRole("button", { name: "应用顺序" }));
    const first = within(screen.getByRole("group", { name: "项目 1" }));
    expect(first.getByLabelText("比赛名称")).toHaveValue("项目丙");
    expect(first.getByLabelText("个人角色")).toHaveValue("分析");
    expect(
      within(screen.getByRole("group", { name: "项目 2" })).getByLabelText(
        "比赛名称",
      ),
    ).toHaveValue("项目甲");
  } finally {
    if (original)
      Object.defineProperty(HTMLDialogElement.prototype, "showModal", original);
    else Reflect.deleteProperty(HTMLDialogElement.prototype, "showModal");
  }
});
