import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { SCHEMA_TEMPLATES } from "@/lib/schema-templates";
import { DashboardClient } from "./ui";

export default async function DashboardPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const [recordsResult, runsResult] = await Promise.all([
    supabase.from("extracted_records").select("*").eq("user_id", user.id).order("created_at", { ascending: false }).limit(50),
    supabase.from("ingestion_runs").select("*").eq("user_id", user.id).order("created_at", { ascending: false }).limit(50),
  ]);

  return (
    <DashboardClient
      email={user.email ?? ""}
      templates={SCHEMA_TEMPLATES}
      initialRecords={recordsResult.data ?? []}
      initialRuns={runsResult.data ?? []}
    />
  );
}
