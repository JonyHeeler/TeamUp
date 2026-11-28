import { useState } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import ProfileEditor from "./ProfileEditor";
import type { ProfileInput } from "./api/client";

it("lets the owner control visibility of required profile fields", async () => {
  const save = vi.fn();
  const initial: ProfileInput = {
    nickname: "小明",
    qq: "DEMO-QQ-1",
    college: "学院",
    major: "专业",
    grade: "大三",
    contribution: "数据分析",
    skills: ["data-analysis"],
    publicFields: {
      qq: true,
      college: true,
      major: false,
      grade: false,
      experience: false,
      competitionIntent: false,
    },
  };
  function Editor() {
    const [profile, setProfile] = useState(initial);
    return (
      <ProfileEditor
        profile={profile}
        onChange={setProfile}
        onSave={() => save(profile)}
        busy={false}
      >
        {null}
      </ProfileEditor>
    );
  }
  render(<Editor />);
  const college = screen.getByRole("button", { name: "公开学院" });
  const major = screen.getByRole("button", { name: "公开专业" });
  const grade = screen.getByRole("button", { name: "公开年级" });
  expect(college).toHaveAttribute("aria-pressed", "true");
  expect(major).toHaveAttribute("aria-pressed", "false");
  expect(screen.queryByText("可见范围")).not.toBeInTheDocument();
  await userEvent.click(college);
  await userEvent.click(major);
  await userEvent.click(grade);
  expect(college).toHaveAttribute("aria-pressed", "false");
  await userEvent.click(screen.getByRole("button", { name: "发布名片" }));
  expect(save).toHaveBeenCalledWith(
    expect.objectContaining({
      publicFields: expect.objectContaining({
        college: false,
        major: true,
        grade: true,
      }),
    }),
  );
});
