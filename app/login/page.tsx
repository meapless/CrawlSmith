"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/browser";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setMessage("");
    const supabase = createClient();
    const response =
      mode === "signin"
        ? await supabase.auth.signInWithPassword({ email, password })
        : await supabase.auth.signUp({ email, password });
    setLoading(false);

    if (response.error) {
      setMessage(response.error.message);
      return;
    }

    router.push("/dashboard");
    router.refresh();
  }

  return (
    <main className="shell" style={{ maxWidth: 520 }}>
      <form className="card grid" onSubmit={submit}>
        <div>
          <p className="muted" style={{ fontWeight: 700 }}>SCHEMAFLOW AUTH</p>
          <h1>Sign in to your sandbox</h1>
          <p className="muted">Records are scoped to your Supabase Auth user via RLS.</p>
        </div>
        <input className="field" type="email" placeholder="email@example.com" value={email} onChange={(event) => setEmail(event.target.value)} required />
        <input className="field" type="password" placeholder="Password" value={password} onChange={(event) => setPassword(event.target.value)} required />
        {message && <p style={{ color: "#fca5a5" }}>{message}</p>}
        <button className="button" disabled={loading} type="submit">
          {loading ? "Working..." : mode === "signin" ? "Sign in" : "Create account"}
        </button>
        <button className="button secondary" type="button" onClick={() => setMode(mode === "signin" ? "signup" : "signin")}>
          {mode === "signin" ? "Need an account? Sign up" : "Have an account? Sign in"}
        </button>
      </form>
    </main>
  );
}
