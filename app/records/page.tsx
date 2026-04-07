import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export default async function RecordsPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: records } = await supabase
    .from("extracted_records")
    .select("*")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(100);

  return (
    <main className="shell">
      <header className="card">
        <p className="muted" style={{ fontWeight: 700 }}>SCHEMAFLOW RECORDS</p>
        <h1>Extracted records</h1>
        <p className="muted">Every row is scoped to your Supabase Auth user through RLS.</p>
        <Link className="button secondary" href="/dashboard">Back to dashboard</Link>
      </header>

      <section className="grid" style={{ marginTop: 18 }}>
        {(records ?? []).map((record) => (
          <article key={record.id} className="card">
            <p className="muted">{record.template_id} | confidence {record.confidence ?? "n/a"}</p>
            <pre style={{ whiteSpace: "pre-wrap", overflowX: "auto" }}>
              {JSON.stringify(record.record_json, null, 2)}
            </pre>
            {record.source_url && <a className="muted" href={record.source_url} target="_blank">Source</a>}
          </article>
        ))}
        {!(records ?? []).length && <p className="muted">No records yet. Run an ingestion from the dashboard.</p>}
      </section>
    </main>
  );
}
