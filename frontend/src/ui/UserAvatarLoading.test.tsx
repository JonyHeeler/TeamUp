import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { UserAvatar } from "./UserAvatar";

const catalog = vi.hoisted(() => {
  let fail!: (reason: Error) => void;
  const loading = new Promise<never>((_, reject) => {
    fail = reject;
  });
  return { loading, fail };
});

vi.mock("@winkfold/avatars", () => catalog.loading);
afterEach(cleanup);

it("keeps a neutral, same-size avatar and preserves the surrounding page if the catalog request fails", async () => {
  const { container } = render(
    <article>
      <h2>公开名片</h2>
      <UserAvatar userId="student" avatarId="pixels/beret" size={22} />
    </article>,
  );

  const loadingAvatar = container.querySelector("svg");
  expect(loadingAvatar).toHaveAttribute("width", "22");
  expect(loadingAvatar).not.toHaveAttribute("data-wf-id");

  await act(async () => {
    catalog.fail(new Error("Avatar catalog unavailable"));
    await vi.dynamicImportSettled();
  });

  const fallback = container.querySelector("svg");
  expect(fallback).toHaveAttribute("width", "22");
  expect(fallback).not.toHaveAttribute("data-wf-id");
  expect(screen.getByRole("heading", { name: "公开名片" })).toBeVisible();
});
