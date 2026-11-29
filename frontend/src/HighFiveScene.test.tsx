import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import HighFiveScene from "./HighFiveScene";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

it("replays only after 15 seconds since the previous animation", () => {
  const clock = vi.spyOn(Date, "now").mockReturnValue(100_000);
  const first = render(<HighFiveScene />);
  expect(screen.getByRole("img")).toHaveClass("is-animated");
  first.unmount();
  clock.mockReturnValue(114_999);
  const second = render(<HighFiveScene />);
  expect(screen.getByRole("img")).not.toHaveClass("is-animated");
  second.unmount();
  clock.mockReturnValue(115_000);
  render(<HighFiveScene />);
  expect(screen.getByRole("img")).toHaveClass("is-animated");
});
