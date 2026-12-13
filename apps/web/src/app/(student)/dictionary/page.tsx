import { redirect } from "next/navigation";

/** The dictionary moved into Words. */
export default async function Dictionary({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q } = await searchParams;
  redirect(q ? `/vocabulary?q=${encodeURIComponent(q)}` : "/vocabulary");
}
