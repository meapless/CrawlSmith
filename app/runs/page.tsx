import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export default async function RunsPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: runs } = await supabase
    .from("ingestion_runs")
    .select("*")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(100);

  return (
    <main className="shell">
      <header className="card">
        <p className="muted" style={{ fontWeight: 700 }}>SCHEMAFLOW RUNS</p>
        <h1>Ingestion runs</h1>
        <p className="muted">Audit crawl, GLM model, token count, status, and error details.</p>
        <Link className="button secondary" href="/dashboard">Back to dashboard</Link>
      </header>

      <section className="grid" style={{ marginTop: 18 }}>
        {(runs ?? []).map((run) => (
          <article key={run.id} className="card">
            <strong>{run.status}</strong>
            <p className="muted">{run.input_type} | {run.template_id} | {run.model ?? "pending"} | {run.token_count ?? 0} tokens</p>
            <p className="muted">Source: {run.source_url ?? "none"}</p>
            {run.error_message && <p style={{ color: "#fca5a5" }}>{run.error_message}</p>}
          </article>
        ))}
        {!(runs ?? []).length && <p className="muted">No runs yet. Run an ingestion from the dashboard.</p>}
      </section>
    </main>
  );
}
