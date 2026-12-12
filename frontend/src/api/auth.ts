import { ApiError, clearCsrfToken, request, send, write } from "./http";
import type { Schemas } from "./types";

/** Calls the account authentication endpoints. */
export const authApi = {
  /** Loads available authentication modes. */
  capabilities: () =>
    request<Schemas["AuthCapabilities"]>("/auth/capabilities"),
  /** Signs in a student account. */
  login: (payload: Schemas["AuthCredentials"]) =>
    request<Schemas["StudentSessionUser"]>(
      "/auth/login",
      write("POST", payload),
    ),
  /** Registers and signs in a student account. */
  register: (payload: Schemas["AuthRegistration"]) =>
    request<Schemas["StudentSessionUser"]>(
      "/auth/register",
      write("POST", payload),
    ),
  /** Saves the current student's first avatar choice. */
  chooseAvatar: (payload: Schemas["AvatarChoice"]) =>
    request<Schemas["StudentSessionUser"]>(
      "/auth/avatar",
      write("PUT", payload),
    ),
  /** Changes the current password. */
  change: async (payload: Schemas["ChangePassword"]) => {
    await send("/auth/password/change", write("POST", payload));
    clearCsrfToken();
  },
  /** Signs out the current account. */
  logout: async () => {
    try {
      await send("/auth/logout", { method: "POST" });
    } catch (error) {
      if (!(error instanceof ApiError) || error.code !== "unauthorized")
        throw error;
    }
    clearCsrfToken();
  },
};
