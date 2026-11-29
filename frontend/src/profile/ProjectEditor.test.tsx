import { useState } from "react";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it } from "vitest";
import ProjectEditor from "./ProjectEditor";

it("moves a project to a chosen position without losing its fields", async () => {
  function Editor() {
    const [projects, setProjects] = useState([
      { competition: "项目甲", role: "开发", award: "", description: "" },
      { competition: "项目乙", role: "设计", award: "", description: "" },
      { competition: "项目丙", role: "分析", award: "", description: "" },
    ]);
    return <ProjectEditor projects={projects} setProjects={setProjects} />;
  }

  render(<Editor />);
  await userEvent.selectOptions(screen.getByLabelText("项目 3 的顺序"), "0");
  const first = within(screen.getByRole("group", { name: "项目 1" }));
  expect(first.getByLabelText("比赛名称")).toHaveValue("项目丙");
  expect(first.getByLabelText("个人角色")).toHaveValue("分析");
  expect(
    within(screen.getByRole("group", { name: "项目 2" })).getByLabelText(
      "比赛名称",
    ),
  ).toHaveValue("项目甲");
});
