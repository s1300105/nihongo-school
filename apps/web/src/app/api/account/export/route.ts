import { getSession } from "@/lib/auth";
import { exportOf } from "@/lib/server/export";

/** "Download my data" (/account): everything kept about the signed-in person, as one JSON file, made on the spot. */
export async function GET() {
  const s = await getSession();
  if (!s) return new Response(null, { status: 401 });
  const body = JSON.stringify({ made_at: new Date().toISOString(), ...(await exportOf(s.userId)) }, null, 1);
  // (as a stream: the host refuses a whole answer over 4.5 MB)
  return new Response(new Blob([body]).stream(), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": 'attachment; filename="nihongo-school-data.json"',
      "Cache-Control": "no-store",
    },
  });
}
