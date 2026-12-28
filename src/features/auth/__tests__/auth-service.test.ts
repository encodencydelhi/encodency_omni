import test from "node:test";
import assert from "node:assert/strict";
import { apiClient } from "@/lib/api/client";
import type { RequestSpec } from "@/lib/api/transport";
import { authService } from "../services/auth-service";

test("a direct reviewer session restores the server principal without requesting a TOTP challenge", async context => {
  const calls: string[] = [];
  context.mock.method(apiClient, "request", async <T,>(spec: RequestSpec): Promise<T> => {
    calls.push(spec.path);
    if (spec.path === "/auth/login") return { status: "authenticated" } as T;
    assert.equal(spec.path, "/users/me");
    return { id: "reviewer", email: "reviewer@example.test", totpEnabled: false, platformRole: null, memberships: [], isMetaReviewer: true } as T;
  });
  const result = await authService.login({ email: "reviewer@example.test", password: "synthetic-password-only" });
  assert.equal(result.status, "authenticated");
  if (result.status === "authenticated") assert.equal(result.user.isMetaReviewer, true);
  assert.deepEqual(calls, ["/auth/login", "/users/me"]);
});

test("a normal login still returns its enrollment challenge without restoring a session", async context => {
  const calls: string[] = [];
  context.mock.method(apiClient, "request", async <T,>(spec: RequestSpec): Promise<T> => {
    calls.push(spec.path);
    return { status: "challenge", challengeType: "enrollment", challengeToken: "challenge", expiresAt: "2026-12-28T12:00:00Z" } as T;
  });
  const result = await authService.login({ email: "owner@example.test", password: "synthetic-password-only" });
  assert.equal(result.status, "challenge");
  if (result.status === "challenge") assert.equal(result.challenge.type, "enrollment");
  assert.deepEqual(calls, ["/auth/login"]);
});
