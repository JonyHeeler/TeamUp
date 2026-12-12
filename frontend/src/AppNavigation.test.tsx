import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import App from "./App";

const accountPage = vi.hoisted(() => {
  let finish!: () => void;
  const loading = new Promise<void>((resolve) => {
    finish = resolve;
  });
  return { loading, finish };
});

vi.mock("./pages/AuthPages", async (importOriginal) => {
  await accountPage.loading;
  return importOriginal();
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  window.history.replaceState(null, "", "/");
});

it("animates and focuses loaded page content, including browser Back", async () => {
  window.history.replaceState(null, "", "/people");
  vi.stubGlobal("scrollTo", vi.fn());
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      if (url.endsWith("/auth/capabilities"))
        return Response.json({ mode: "student" });
      if (url.endsWith("/me")) return new Response(null, { status: 401 });
      return Response.json({ items: [] });
    }),
  );
  render(<App />);
  const animate = vi.fn(() => ({ cancel: vi.fn() }));
  Object.defineProperty(screen.getByRole("main"), "animate", {
    value: animate,
  });

  await userEvent.click(await screen.findByRole("button", { name: "登录" }));
  expect(window.location.pathname).toBe("/login");
  expect(
    screen.queryByRole("heading", { name: "登录或注册" }),
  ).not.toBeInTheDocument();
  expect(animate).not.toHaveBeenCalled();
  await act(async () => {
    accountPage.finish();
    await vi.dynamicImportSettled();
  });
  const heading = await screen.findByRole("heading", { name: "登录或注册" });
  await waitFor(() => expect(heading).toHaveFocus());
  expect(animate).toHaveBeenCalledTimes(1);

  window.history.back();
  const people = await screen.findByRole("heading", { name: "找队友" });
  await waitFor(() => expect(people).toHaveFocus());
  expect(animate).toHaveBeenCalledTimes(2);
});
