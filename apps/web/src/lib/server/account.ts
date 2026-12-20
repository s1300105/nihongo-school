import "server-only";
import { adminClient } from "@/lib/server/admin";

/**
 * Deletes the student's account now, without waiting for the worker (which is not running in production).
 * The App Store asks that an app lets people delete their account from inside it (guideline 5.1.1(v)).
 * Deleting the auth user cascades to the profile and every learning record; the audit log keeps the fact.
 * Call only with the signed-in user's own id.
 */
export async function deleteOwnAccount(userId: string): Promise<void> {
  const admin = adminClient();
  const { error: logError } = await admin
    .from("audit_log")
    .insert({ actor_id: userId, action: "data.delete", target_type: "user", target_id: userId });
  if (logError) throw new Error(logError.message);
  const { error } = await admin.auth.admin.deleteUser(userId);
  if (error) throw new Error(error.message);
}
