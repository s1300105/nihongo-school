import { beforeEach, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const made: string[] = [];
let answers: (string | null)[] = []; // what each try to sign in says: an error, or null when it works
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
        const message = answers.shift() ?? null;
        return { error: message ? { message } : null };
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
  answers = ["Email link is invalid or has expired"];
  await devSignIn("a");
  expect(used).toEqual(["t1", "t2"]);
});

it("makes one link when it works, and gives up after the second", async () => {
  answers = [];
  await devSignIn("a");
  expect(used).toEqual(["t1"]);
  answers = ["expired", "expired"];
  await expect(devSignIn("a")).rejects.toThrow("expired");
});

it("signs nobody in when the switch is off, or as an account not in the list", async () => {
  await expect(devSignIn("b")).rejects.toThrow();
  vi.stubEnv("DEV_SWITCH", "");
  await expect(devSignIn("a")).rejects.toThrow();
  expect(used).toEqual([]);
});
