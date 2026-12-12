import {
  cleanup,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { StrictMode } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import fixture from "../../../../contracts/examples/demo.json";
import App from "../../App";

const avatarId = "pixels/beret";

beforeEach(() => {
  vi.stubGlobal("scrollTo", vi.fn());
  // jsdom doesn't implement the modal lifecycle.
  HTMLDialogElement.prototype.showModal ??= function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close ??= function () {
    this.open = false;
  };
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

/** Supplies account endpoints and shared read-only discovery fixtures. */
function mockStudentApi(
  handleAccountRoute: (path: string) => Response | undefined,
) {
  const fetchMock = vi.fn(async (url: string, _init?: RequestInit) => {
    const path = new URL(url, window.location.origin).pathname;
    const accountResponse = handleAccountRoute(path);
    if (accountResponse) return accountResponse;
    switch (path) {
      case "/api/v1/auth/capabilities":
        return Response.json({ mode: "student" });
      case "/api/v1/me":
        return new Response(null, { status: 401 });
      case "/api/v1/competitions":
        return Response.json(fixture.competitions);
      case "/api/v1/recruitments":
        return Response.json(fixture.recruitments);
      case "/api/v1/me/recruitments":
      case "/api/v1/me/intents":
        return Response.json({ items: [] });
      default:
        return Response.json({ error: { code: "not_found" } }, { status: 404 });
    }
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

it("requires an avatar from the full catalog before registering an unknown student ID", async () => {
  const fetchMock = mockStudentApi((path) => {
    if (path === "/api/v1/auth/login")
      return Response.json(
        { error: { code: "student_not_registered", message: "学号未注册" } },
        { status: 401 },
      );
    if (path === "/api/v1/auth/register")
      return Response.json(
        {
          userId: "new-student",
          nickname: "未设置昵称",
          kind: "student",
          avatarId,
        },
        { status: 201 },
      );
  });
  window.history.replaceState(null, "", "/login");
  render(
    <StrictMode>
      <App />
    </StrictMode>,
  );

  const user = userEvent.setup();
  await user.type(await screen.findByLabelText("学号"), "0012345678");
  await user.click(screen.getByRole("button", { name: "继续" }));
  const dialog = await screen.findByRole("dialog", { name: "选择头像并注册" });
  const create = within(dialog).getByRole("button", { name: "创建账号" });
  expect(create).toBeDisabled();
  expect(fetchMock).not.toHaveBeenCalledWith(
    "/api/v1/auth/register",
    expect.anything(),
  );
  await user.click(within(dialog).getByRole("button", { name: "Pixels" }));
  await user.click(within(dialog).getByRole("radio", { name: "Beret" }));
  await user.click(create);

  expect(await screen.findByText("学号未注册，已为你创建账号")).toBeVisible();
  expect(screen.getByRole("heading", { name: "让队友认识你" })).toBeVisible();
  expect(fetchMock).toHaveBeenCalledWith(
    "/api/v1/auth/register",
    expect.objectContaining({
      method: "POST",
      body: JSON.stringify({ studentId: "0012345678", password: "", avatarId }),
    }),
  );

  await user.click(screen.getByRole("button", { name: "稍后再说" }));
  await user.click(await screen.findByRole("button", { name: "创建名片" }));
  expect(
    await screen.findByRole("button", { name: "公开QQ 号" }),
  ).toHaveAttribute("aria-pressed", "true");
  const visibilityControls = screen.getAllByRole("button", { name: /^公开/ });
  expect(visibilityControls).toHaveLength(6);
  for (const control of visibilityControls)
    expect(control).toHaveAttribute("aria-pressed", "true");
  expect(fetchMock).not.toHaveBeenCalledWith(
    "/api/v1/me/profile",
    expect.objectContaining({ method: "PUT" }),
  );
});

it("offers a Bloom avatar on first sign-in and saves a chosen design before returning to discovery", async () => {
  const { userId, nickname } = fixture.personas.captain;
  const student = { userId, nickname, kind: "student" };
  const fetchMock = mockStudentApi((path) => {
    if (path === "/api/v1/auth/login") return Response.json(student);
    if (path === "/api/v1/auth/avatar")
      return Response.json({ ...student, avatarId });
  });
  const returnTo = "/teams?competition=mcm-icm";
  window.history.replaceState(
    null,
    "",
    `/login?returnTo=${encodeURIComponent(returnTo)}`,
  );
  render(<App />);

  const user = userEvent.setup();
  await user.type(await screen.findByLabelText("学号"), "teamupcaptain");
  await user.click(screen.getByRole("button", { name: "继续" }));
  await screen.findByRole("heading", { name: "选择头像" });
  const account = screen.getByRole("button", { name: "林舟，账号安全" });
  expect(account.querySelector("svg")).toHaveAttribute("data-wf-pack", "bloom");

  await user.click(screen.getByRole("button", { name: "Pixels" }));
  await user.click(screen.getByRole("radio", { name: "Beret" }));
  await user.click(screen.getByRole("button", { name: "确认头像" }));

  expect(fetchMock).toHaveBeenCalledWith(
    "/api/v1/auth/avatar",
    expect.objectContaining({
      method: "PUT",
      body: JSON.stringify({ avatarId }),
    }),
  );
  expect(await screen.findByRole("heading", { name: "找队伍" })).toBeVisible();
  expect(window.location.pathname + window.location.search).toBe(returnTo);
  await waitFor(() =>
    expect(account.querySelector("svg")).toHaveAttribute(
      "data-wf-id",
      avatarId,
    ),
  );
});
