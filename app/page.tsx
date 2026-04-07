import Link from "next/link";

export default function HomePage() {
  return (
    <main className="shell">
      <section className="grid two" style={{ alignItems: "center", minHeight: "78vh" }}>
        <div>
          <p className="muted" style={{ fontWeight: 700, letterSpacing: "0.12em" }}>
            GLM 5.1 WEB INGESTION DEMO
          </p>
          <h1 style={{ fontSize: "clamp(44px, 8vw, 86px)", lineHeight: 0.95, margin: "18px 0" }}>
            Turn messy web pages into structured records.
          </h1>
          <p className="muted" style={{ fontSize: 18, lineHeight: 1.7, maxWidth: 640 }}>
            SchemaFlow crawls public URLs, accepts raw text or images, asks GLM to normalize the messy content into a selected schema, deduplicates the result, and stores it as queryable JSON.
          </p>
          <div style={{ display: "flex", gap: 12, marginTop: 28, flexWrap: "wrap" }}>
            <Link className="button" href="/dashboard">Open demo</Link>
            <a className="button secondary" href="#architecture">See architecture</a>
          </div>
        </div>
        <div className="card">
          <h2 style={{ marginTop: 0 }}>Built-in workflows</h2>
          <div className="grid">
            <div className="card">
              <strong>Job Intel</strong>
              <p className="muted">Extract role, company, location, salary, skills, seniority, apply URL, and confidence.</p>
            </div>
            <div className="card">
              <strong>Product Monitor</strong>
              <p className="muted">Extract product name, brand, price, currency, availability, specs, image URL, and confidence.</p>
            </div>
            <div className="card">
              <strong>Custom schema</strong>
              <p className="muted">Paste your own field list or JSON shape and let GLM return usable structured data.</p>
            </div>
          </div>
        </div>
      </section>

      <section id="architecture" className="card">
        <h2>Architecture</h2>
        <pre style={{ whiteSpace: "pre-wrap", color: "#d4d4d8" }}>{`URL / Text / Image
  -> Crawl4AI worker or GLM vision
  -> GLM 5.1 schema normalization
  -> duplicate fingerprint
  -> Supabase JSONB record store
  -> dashboard and exported records`}</pre>
        <p className="muted">
          This public demo is generic. The private Hapnin events app is one production case study powered by the same ingestion pattern.
        </p>
      </section>
    </main>
  );
}
