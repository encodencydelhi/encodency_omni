import { apiClient } from "@/lib/api/client";
import { ApiError } from "@/types/api";
import type {
  AuthenticatedUser,
  ChangePasswordResponse,
  ChallengeVerification,
  CurrentUserResponse,
  DisableTotpResponse,
  EnrollmentResult,
  EnrollmentVerifiedResponse,
  LoginChallengeResponse,
  LoginCredentials,
  LoginResult,
  OwnSessionItem,
  RegenerateRecoveryCodesResponse,
  TotpReplacementAuthorization,
  TotpReplacementCompletedResponse,
  TotpReplacementPendingResponse,
  TotpSetupResponse,
} from "@/types/domain/auth";
import { toAuthenticatedUser, toChallenge } from "./auth-mapping";

/**
 * The only module that knows how a session is created, restored or destroyed.
 *
 * The session itself is the backend's HttpOnly `omni_session` cookie — this
 * code never sees or stores it. Signing in normally uses two steps (mandatory
 * MFA): credentials produce a challenge, and only a verified second factor
 * makes the server set the cookie. Who the user is — and what they may open —
 * is then read from GET /users/me, never inferred locally.
 */
const bearer = (challengeToken: string) => ({ Authorization: `Bearer ${challengeToken}` });

async function fetchCurrentUser(): Promise<AuthenticatedUser> {
  const profile = await apiClient.request<CurrentUserResponse>({
    method: "GET",
    path: "/users/me",
    skipSessionExpiry: true,
  });
  return toAuthenticatedUser(profile);
}

export const authService = {
  async login({ email, password }: LoginCredentials): Promise<LoginResult> {
    const response = await apiClient.request<LoginChallengeResponse | { status: "authenticated" }>({
      method: "POST",
      path: "/auth/login",
      body: { email, password },
      skipSessionExpiry: true,
    });
    if (response.status === "authenticated") return { status: "authenticated", user: await fetchCurrentUser() };
    return { status: "challenge", challenge: toChallenge(response, email) };
  },

  async setupTotp(challengeToken: string): Promise<TotpSetupResponse> {
    return apiClient.request<TotpSetupResponse>({
      method: "POST",
      path: "/auth/totp/setup",
      headers: bearer(challengeToken),
      skipSessionExpiry: true,
    });
  },

  /** First-time enrollment. Returns the one-time recovery codes; they are never stored anywhere. */
  async verifyTotpSetup({ challengeToken, code }: ChallengeVerification): Promise<EnrollmentResult> {
    const response = await apiClient.request<EnrollmentVerifiedResponse>({
      method: "POST",
      path: "/auth/totp/verify-setup",
      body: { code },
      headers: bearer(challengeToken),
      skipSessionExpiry: true,
    });
    return { user: await fetchCurrentUser(), recoveryCodes: response.recoveryCodes ?? [] };
  },

  async verifyTotp({ challengeToken, code }: ChallengeVerification): Promise<AuthenticatedUser> {
    await apiClient.request({
      method: "POST",
      path: "/auth/verify-totp",
      body: { code },
      headers: bearer(challengeToken),
      skipSessionExpiry: true,
    });
    return fetchCurrentUser();
  },

  async verifyRecoveryCode({ challengeToken, code }: ChallengeVerification): Promise<AuthenticatedUser> {
    await apiClient.request({
      method: "POST",
      path: "/auth/verify-recovery-code",
      body: { code },
      headers: bearer(challengeToken),
      skipSessionExpiry: true,
    });
    return fetchCurrentUser();
  },

  /**
   * Step 1 of MFA rotation (signed-in). Authorises with the CURRENT TOTP or a
   * recovery code; returns a pending challenge + QR for the NEW secret. The
   * active factor is unchanged until verifyTotpReplacement succeeds.
   * 401 here means "code rejected", not a lost session — skipSessionExpiry.
   */
  async requestTotpReplacement(authorization: TotpReplacementAuthorization): Promise<TotpReplacementPendingResponse> {
    return apiClient.request<TotpReplacementPendingResponse>({
      method: "POST",
      path: "/auth/totp/replace",
      body: authorization.recoveryCode !== undefined ? { recoveryCode: authorization.recoveryCode } : { code: authorization.code },
      skipSessionExpiry: true,
    });
  },

  /**
   * Step 2 of MFA rotation: confirm a code from the NEW authenticator entry.
   * On success the server swaps the secret, invalidates unused recovery codes,
   * issues a fresh set and revokes every other session (this one is kept).
   */
  async verifyTotpReplacement({ challengeToken, code }: ChallengeVerification): Promise<TotpReplacementCompletedResponse> {
    return apiClient.request<TotpReplacementCompletedResponse>({
      method: "POST",
      path: "/auth/totp/verify-replacement",
      body: { code },
      headers: bearer(challengeToken),
      skipSessionExpiry: true,
    });
  },

  /** Re-reads the signed-in user (e.g. after memberships change). */
  fetchCurrentUser,

  /**
   * Rehydrates the session on a cold load. Returns null rather than throwing
   * when there is simply nobody signed in.
   */
  async restore(): Promise<AuthenticatedUser | null> {
    try {
      return await fetchCurrentUser();
    } catch (error) {
      if (ApiError.isApiError(error) && error.status === 401) return null;
      throw error;
    }
  },

  /** Revokes the backend session. Callers clear local state whether or not this succeeds. */
  async logout(): Promise<void> {
    await apiClient.request({ method: "POST", path: "/auth/logout", skipSessionExpiry: true });
  },

  /** Changes the signed-in user's password. Always requires the current password; the server revokes every other session. */
  async changePassword(input: { currentPassword: string; newPassword: string }): Promise<ChangePasswordResponse> {
    return apiClient.request<ChangePasswordResponse>({
      method: "POST",
      path: "/auth/change-password",
      body: input,
    });
  },

  /** The signed-in user's own active sessions, most recently seen first. */
  async listSessions(): Promise<{ items: OwnSessionItem[] }> {
    return apiClient.request<{ items: OwnSessionItem[] }>({ method: "GET", path: "/auth/sessions" });
  },

  /** Revokes ONE of the signed-in user's own sessions. */
  async revokeSession(sessionId: string): Promise<{ status: string; revoked: boolean }> {
    return apiClient.request({ method: "DELETE", path: `/auth/sessions/${sessionId}` });
  },

  /** Signs out everywhere: revokes ALL sessions including the current one; the cookie is cleared server-side. */
  async logoutAll(): Promise<void> {
    await apiClient.request({ method: "POST", path: "/auth/logout-all" });
  },

  /** Removes MFA, authorised with the CURRENT TOTP or a recovery code. The next sign-in re-offers enrollment. */
  async disableTotp(authorization: TotpReplacementAuthorization): Promise<DisableTotpResponse> {
    return apiClient.request<DisableTotpResponse>({
      method: "POST",
      path: "/auth/totp/disable",
      body: authorization.recoveryCode !== undefined ? { recoveryCode: authorization.recoveryCode } : { code: authorization.code },
      skipSessionExpiry: true,
    });
  },

  /** Rotates recovery codes. Only a CURRENT TOTP code authorises this; the new set is returned exactly once. */
  async regenerateRecoveryCodes(code: string): Promise<RegenerateRecoveryCodesResponse> {
    return apiClient.request<RegenerateRecoveryCodesResponse>({
      method: "POST",
      path: "/auth/totp/recovery-codes",
      body: { code },
      skipSessionExpiry: true,
    });
  },

  async requestPasswordReset(email: string): Promise<void> {
    await apiClient.request({ method: "POST", path: "/auth/forgot-password", body: { email }, skipSessionExpiry: true });
  },

  async resetPassword(token: string, password: string): Promise<void> {
    await apiClient.request({
      method: "POST",
      path: "/auth/reset-password",
      body: { token, password },
      skipSessionExpiry: true,
    });
  },

  /**
   * Minimal authenticated verification endpoint from TASK-03.
   * Calls GET /auth/me to verify that the session cookie is valid and returns { userId }.
   */
  async getAuthMe(): Promise<{ userId: string }> {
    return apiClient.request<{ userId: string }>({
      method: "GET",
      path: "/auth/me",
      skipSessionExpiry: true,
    });
  },
};
