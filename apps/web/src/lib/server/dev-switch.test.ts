import { beforeEach, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const made: string[] = [];
let answers: string[] = []; // the error code each try to sign in gives; none left: it works
const used: string[] = [];
vi.mock("@/lib/server/admin", () => ({
  adminClient: () => ({
    from: () => ({ select: () => ({ order: async () => ({ data: [{ id: "a", display_name: "A", user_roles: [{ role: "student" }], students: null }] }) }) }),
    auth: {
      admin: {
        getUserById: async () => ({ data: { user: { email: "a@example.com" } }, error: null }),
        generateLink: async () => {
          made.push(`t${made.length + 1}`);
          return { data: { properties: { hashed_token: made.at(-1) } }, error: null };
        },
      },
    },
  }),
}));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: {
      verifyOtp: async ({ token_hash }: { token_hash: string }) => {
        used.push(token_hash);
        const code = answers.shift();
        return { error: code ? { code, message: code } : null };
      },
    },
  }),
}));
import { devSignIn } from "./dev-switch";

beforeEach(() => {
  made.length = used.length = 0;
  vi.stubEnv("DEV_SWITCH", "1");
});

it("signs in with a new link when the first one was replaced by another tap", async () => {
  answers = ["otp_expired"];
  await devSignIn("a");
  expect(used).toEqual(["t1", "t2"]);
});

it("makes one link when it works, and gives up after the second", async () => {
  answers = [];
  await devSignIn("a");
  expect(used).toEqual(["t1"]);
  answers = ["otp_expired", "otp_expired"];
  await expect(devSignIn("a")).rejects.toThrow("otp_expired");
  expect(used).toEqual(["t1", "t2", "t3"]);
});

it("does not try again for another error, such as too many requests", async () => {
  answers = ["over_request_rate_limit"];
  await expect(devSignIn("a")).rejects.toThrow("over_request_rate_limit");
  expect([made, used]).toEqual([["t1"], ["t1"]]);
});

it("signs nobody in when the switch is off, or as an account not in the list", async () => {
  await expect(devSignIn("b")).rejects.toThrow();
  vi.stubEnv("DEV_SWITCH", "");
  await expect(devSignIn("a")).rejects.toThrow();
  expect(used).toEqual([]);
});
