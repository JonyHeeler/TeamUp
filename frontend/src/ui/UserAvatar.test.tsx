import { fireEvent, render } from "@testing-library/react";
import { expect, it } from "vitest";
import { UserAvatar } from "./UserAvatar";

const userId = "10000000-0000-4000-8000-000000000001";
const otherUserId = "10000000-0000-4000-8000-000000000002";

it("uses the same Bloom artwork for the same ID across mounts and sizes", () => {
  const first = render(<UserAvatar userId={userId} size={22} />);
  const firstAvatar = first.container.querySelector("svg");
  const artwork = firstAvatar?.getAttribute("data-wf-id");
  expect(artwork).toMatch(/^bloom\//);
  expect(firstAvatar).toHaveAttribute("width", "22");
  expect(firstAvatar).toHaveAttribute("aria-hidden", "true");
  expect(firstAvatar?.outerHTML).not.toContain(userId);
  first.unmount();

  const second = render(<UserAvatar userId={userId} />);
  expect(second.container.querySelector("svg")).toHaveAttribute(
    "data-wf-id",
    artwork,
  );
  expect(second.container.querySelector("svg")).toHaveAttribute("width", "32");

  second.rerender(<UserAvatar userId={otherUserId} />);
  expect(second.container.querySelector("svg")).not.toHaveAttribute(
    "data-wf-id",
    artwork,
  );
});

it("prefers custom photos, falls back on failure, and accepts a replacement", () => {
  const { container, rerender } = render(
    <UserAvatar userId={userId} src="/custom.webp" size={22} />,
  );
  const photo = container.querySelector("img")!;
  expect(photo).toHaveAttribute("src", "/custom.webp");
  expect(photo).toHaveAttribute("width", "22");
  expect(container.querySelector("svg")).toBeNull();

  fireEvent.error(photo);
  expect(container.querySelector("svg")).toHaveAttribute("width", "22");
  expect(container.querySelector("svg")?.getAttribute("data-wf-id")).toMatch(
    /^bloom\//,
  );

  rerender(<UserAvatar userId={userId} src="/replacement.webp" size={22} />);
  expect(container.querySelector("img")).toHaveAttribute(
    "src",
    "/replacement.webp",
  );
});

it("keeps the original silhouette for a record without an ID or usable photo", () => {
  const { container } = render(<UserAvatar src="/legacy.webp" size={22} />);
  const photo = container.querySelector("img")!;
  expect(photo).toHaveAttribute("src", "/legacy.webp");

  fireEvent.error(photo);
  const fallback = container.querySelector("svg");
  expect(fallback).toHaveAttribute("viewBox", "0 0 24 24");
  expect(fallback).toHaveAttribute("width", "22");
  expect(fallback).not.toHaveAttribute("data-wf-id");
});
