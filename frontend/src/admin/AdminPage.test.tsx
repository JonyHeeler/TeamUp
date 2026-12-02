import {
  cleanup,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import AdminPage from "./AdminPage";

const account = {
  userId: "student",
  studentId: "20260001",
  nickname: "小队员",
  status: "active",
  verifiedAt: null,
  isAdmin: false,
};

const overview = {
  accounts: 1,
  unverifiedAccounts: 1,
  publicProfiles: 1,
  publicRecruitments: 0,
  pendingIntents: 0,
  acceptedIntents: 0,
  declinedIntents: 0,
};

function setup() {
  const onChange = vi.fn();
  const onAccessLost = vi.fn();
  render(
    <AdminPage
      me={{
        userId: "operator",
        nickname: "平台管理员",
        kind: "student",
        isAdmin: true,
      }}
      navigate={vi.fn()}
      onChange={onChange}
      onAccessLost={onAccessLost}
    />,
  );
  return { user: userEvent.setup(), onAccessLost, onChange };
}

beforeEach(() => {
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

it("shows the generated password only until the administrator closes the dialog", async () => {
  const password = "only-shown-in-this-dialog";
  const fetch = vi.fn((path: string, init?: RequestInit) => {
    if (path.endsWith("/actions")) {
      expect(init?.method).toBe("POST");
      expect(JSON.parse(String(init?.body))).toEqual({
        action: "reset_password",
        reason: "身份已核对",
      });
      return Response.json({ temporaryPassword: password });
    }
    if (path.endsWith("/overview")) return Response.json(overview);
    return Response.json({ items: [account], total: 1 });
  });
  vi.stubGlobal("fetch", fetch);
  const { user, onChange } = setup();

  await user.click(await screen.findByRole("button", { name: /待核验账号/ }));
  expect(fetch).toHaveBeenCalledWith(
    expect.stringContaining("status=unverified"),
    expect.anything(),
  );
  await user.click(await screen.findByRole("button", { name: "查看 小队员" }));
  await user.click(screen.getByRole("button", { name: "重置密码" }));
  expect(screen.getByRole("button", { name: "确认重置密码" })).toBeDisabled();
  await user.type(
    screen.getByRole("textbox", { name: "操作原因" }),
    "  身份已核对  ",
  );
  await user.click(screen.getByRole("button", { name: "确认重置密码" }));
  const dialog = await screen.findByRole("dialog", { name: "临时密码" });
  expect(within(dialog).getByRole("textbox", { name: "临时密码" })).toHaveValue(
    password,
  );
  await user.click(within(dialog).getAllByRole("button", { name: "关闭" })[1]);
  await waitFor(() => expect(screen.queryByDisplayValue(password)).toBeNull());
  expect(onChange).toHaveBeenCalledOnce();
});

it("refreshes the public queue after hiding a profile and links to its audit record", async () => {
  let hidden = false;
  const fetch = vi.fn((path: string, init?: RequestInit) => {
    if (path.endsWith("/overview"))
      return Response.json({ ...overview, publicProfiles: hidden ? 0 : 1 });
    if (path.endsWith("/moderation")) {
      expect(init?.method).toBe("PATCH");
      expect(JSON.parse(String(init?.body))).toEqual({
        hidden: true,
        reason: "处理违规内容",
      });
      hidden = true;
      return new Response(null, { status: 204 });
    }
    if (path.includes("/profiles?"))
      return Response.json(
        hidden
          ? { items: [], total: 0 }
          : {
              items: [
                {
                  userId: account.userId,
                  studentId: account.studentId,
                  nickname: account.nickname,
                  listed: true,
                  moderationHidden: false,
                  accountActive: true,
                  contribution: "清洗问卷数据",
                  experience: null,
                  customSkills: [],
                  skills: ["data-analysis"],
                },
              ],
              total: 1,
            },
      );
    if (path.includes("/audit?"))
      return Response.json({
        items: [
          {
            id: "event",
            actorNickname: "平台管理员",
            actorStudentId: "20260002",
            action: "profile_hidden",
            targetLabel: account.nickname,
            targetReference: account.studentId,
            reason: "处理违规内容",
            createdAt: "2026-12-02T10:00:00Z",
          },
        ],
        total: 1,
      });
    return Response.json({ items: [account], total: 1 });
  });
  vi.stubGlobal("fetch", fetch);
  const { user } = setup();

  await user.click(await screen.findByRole("button", { name: /公开名片/ }));
  await user.click(await screen.findByRole("button", { name: "查看 小队员" }));
  expect(screen.getByText("清洗问卷数据")).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "隐藏名片" }));
  await user.type(
    screen.getByRole("textbox", { name: "操作原因" }),
    "处理违规内容",
  );
  await user.click(screen.getByRole("button", { name: "确认隐藏名片" }));
  await screen.findByText("没有符合筛选条件的记录。");
  await user.click(screen.getByRole("button", { name: "操作记录" }));
  expect(await screen.findByText("处理违规内容")).toBeInTheDocument();
  expect(screen.getByText("隐藏名片")).toBeInTheDocument();
  expect(screen.getByText("平台管理员 · 20260002")).toBeInTheDocument();
  expect(screen.getByText("小队员 · 20260001")).toBeInTheDocument();
});

it("clears admin records when the server reports access has been revoked", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn((path: string) => {
      if (path.endsWith("/overview")) return Response.json(overview);
      if (path.includes("/audit?"))
        return Response.json(
          { error: { code: "admin_required" } },
          { status: 403 },
        );
      return Response.json({ items: [account], total: 1 });
    }),
  );
  const { user, onAccessLost } = setup();
  expect(await screen.findByText("小队员")).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "操作记录" }));
  await waitFor(() => expect(onAccessLost).toHaveBeenCalledOnce());
  expect(screen.queryByRole("heading", { name: "管理后台" })).toBeNull();
});
