import { redirect } from "next/navigation";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";

export default async function EvalIndex() {
  // Pick the most recent run if available, otherwise send the user to Studio.
  const r = await fetch(`${API_BASE}/api/runs?limit=1`, { cache: "no-store" }).catch(() => null);
  if (!r || !r.ok) redirect("/");
  const list = await r.json();
  if (!Array.isArray(list) || list.length === 0) redirect("/");
  redirect(`/eval/${list[0].id}`);
}
