"use client";

import { useMemo, useState } from "react";
import type { SchemaTemplate, TemplateId } from "@/lib/schema-templates";

interface RecordRow {
  id: string;
  template_id: string;
  source_url: string | null;
  record_json: Record<string, unknown>;
  raw_preview: string | null;
  confidence: number | null;
  created_at: string;
}

interface RunRow {
  id: string;
  template_id: string;
  input_type: string;
  source_url: string | null;
  status: string;
  error_message: string | null;
  model: string | null;
  token_count: number | null;
  created_at: string;
}

export function DashboardClient({
  email,
  templates,
  initialRecords,
  initialRuns,
}: {
  email: string;
  templates: SchemaTemplate[];
  initialRecords: RecordRow[];
  initialRuns: RunRow[];
}) {
  const [templateId, setTemplateId] = useState<TemplateId>("job-intel");
  const [inputMode, setInputMode] = useState<"text" | "url" | "image">("text");
  const [rawText, setRawText] = useState(templates[0].sampleText);
  const [sourceUrl, setSourceUrl] = useState(templates[0].sampleUrl);
  const [imageUrl, setImageUrl] = useState("");
  const [customSchema, setCustomSchema] = useState("");
  const [records, setRecords] = useState(initialRecords);
  const [runs, setRuns] = useState(initialRuns);
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(false);

  const activeTemplate = useMemo(
    () => templates.find((template) => template.id === templateId) ?? templates[0],
    [templateId, templates]
  );

  function switchTemplate(nextId: TemplateId) {
    const template = templates.find((item) => item.id === nextId) ?? templates[0];
    setTemplateId(nextId);
    setRawText(template.sampleText);
    setSourceUrl(template.sampleUrl);
  }

  async function refresh() {
    const [recordResponse, runResponse] = await Promise.all([
      fetch("/api/records", { cache: "no-store" }),
      fetch("/api/runs", { cache: "no-store" }),
    ]);
    if (recordResponse.ok) setRecords((await recordResponse.json()).records ?? []);
    if (runResponse.ok) setRuns((await runResponse.json()).runs ?? []);
  }

  async function submit() {
    setLoading(true);
    setStatus("");
    try {
      const endpoint = `/api/ingest/${inputMode}`;
      const payload =
        inputMode === "url"
          ? { templateId, sourceUrl, customSchema }
          : inputMode === "image"
            ? { templateId, imageUrl, rawText, customSchema }
            : { templateId, rawText, sourceUrl, customSchema };

      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await response.json();
      if (!response.ok) throw new Error(json.error ?? "Ingestion failed");
      setStatus(`${json.status}: ${json.recordId}`);
      await refresh();
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Ingestion failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="shell">
      <header className="card" style={{ display: "flex", justifyContent: "space-between", gap: 16, flexWrap: "wrap" }}>
        <div>
          <p className="muted" style={{ fontWeight: 700 }}>SIGNED IN AS {email}</p>
          <h1 style={{ marginBottom: 0 }}>SchemaFlow dashboard</h1>
          <p className="muted">Choose a schema, ingest messy content, and inspect GLM&apos;s structured JSON output.</p>
        </div>
        <div style={{ display: "flex", gap: 10, alignItems: "flex-start", flexWrap: "wrap" }}>
          <a className="button secondary" href="/records">Records</a>
          <a className="button secondary" href="/runs">Runs</a>
          <form action="/api/auth/signout" method="post">
            <button className="button secondary">Sign out</button>
          </form>
        </div>
      </header>

      <section className="grid two" style={{ marginTop: 18 }}>
        <div className="card grid">
          <label>
            <span className="muted">Template</span>
            <select className="field" value={templateId} onChange={(event) => switchTemplate(event.target.value as TemplateId)}>
              {templates.map((template) => (
                <option key={template.id} value={template.id}>{template.name}</option>
              ))}
            </select>
          </label>

          <div className="card">
            <strong>{activeTemplate.name}</strong>
            <p className="muted">{activeTemplate.description}</p>
            <pre style={{ whiteSpace: "pre-wrap", color: "#d4d4d8" }}>{activeTemplate.fieldGuide}</pre>
          </div>

          <label>
            <span className="muted">Input mode</span>
            <select className="field" value={inputMode} onChange={(event) => setInputMode(event.target.value as "text" | "url" | "image")}>
              <option value="text">Raw text sample</option>
              <option value="url">Public URL via Crawl4AI</option>
              <option value="image">Image URL via GLM vision</option>
            </select>
          </label>

          {inputMode !== "image" && (
            <label>
              <span className="muted">Source URL</span>
              <input className="field" value={sourceUrl} onChange={(event) => setSourceUrl(event.target.value)} placeholder="https://..." />
            </label>
          )}

          {inputMode === "image" && (
            <label>
              <span className="muted">Image URL</span>
              <input className="field" value={imageUrl} onChange={(event) => setImageUrl(event.target.value)} placeholder="https://..." />
            </label>
          )}

          {inputMode !== "url" && (
            <label>
              <span className="muted">Raw text / image instruction</span>
              <textarea className="field" rows={7} value={rawText} onChange={(event) => setRawText(event.target.value)} />
            </label>
          )}

          {templateId === "custom" && (
            <label>
              <span className="muted">Custom schema</span>
              <textarea className="field" rows={7} value={customSchema} onChange={(event) => setCustomSchema(event.target.value)} placeholder='{"field": "description"}' />
            </label>
          )}

          <p className="muted">Advanced URL mode works on public pages Crawl4AI can access. Some websites block crawlers or need custom settings.</p>
          <button className="button" disabled={loading} onClick={submit}>
            {loading ? "Running GLM pipeline..." : "Run ingestion"}
          </button>
          {status && <p className="muted">{status}</p>}
        </div>

        <div className="grid">
          <section className="card">
            <h2>Extracted records</h2>
            <div className="grid">
              {records.map((record) => (
                <article key={record.id} className="card">
                  <p className="muted">{record.template_id} | confidence {record.confidence ?? "n/a"}</p>
                  <pre style={{ whiteSpace: "pre-wrap", overflowX: "auto" }}>{JSON.stringify(record.record_json, null, 2)}</pre>
                  {record.source_url && <a className="muted" href={record.source_url} target="_blank">Source</a>}
                </article>
              ))}
              {!records.length && <p className="muted">No records yet. Run an ingestion.</p>}
            </div>
          </section>

          <section className="card">
            <h2>Runs</h2>
            <div className="grid">
              {runs.map((run) => (
                <div key={run.id} className="card">
                  <strong>{run.status}</strong>
                  <p className="muted">{run.input_type} | {run.template_id} | {run.model ?? "pending"} | {run.token_count ?? 0} tokens</p>
                  {run.error_message && <p style={{ color: "#fca5a5" }}>{run.error_message}</p>}
                </div>
              ))}
            </div>
          </section>
        </div>
      </section>
    </main>
  );
}
