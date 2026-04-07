import crypto from "node:crypto";
import { createClient } from "@/lib/supabase/server";
import { scrapeUrl } from "@/lib/crawl";
import {
  extractStructuredRecord,
  extractStructuredRecordFromImage,
  type ExtractionResult,
} from "@/lib/glm";
import { getTemplate } from "@/lib/schema-templates";

type InputType = "url" | "text" | "image";

interface IngestInput {
  inputType: InputType;
  templateId: string;
  rawText?: string;
  sourceUrl?: string;
  imageUrl?: string;
  customSchema?: string;
}

function makeFingerprint(templateId: string, sourceUrl: string | null, record: Record<string, unknown>) {
  const stable = JSON.stringify({
    templateId,
    sourceUrl,
    recordType: record.record_type ?? null,
    title: record.title ?? record.product_name ?? record.company ?? null,
    name: record.name ?? record.brand ?? null,
  });
  return crypto.createHash("sha256").update(stable).digest("hex");
}

async function requireUser() {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) throw new Error("Unauthorized");
  return { supabase, user };
}

async function createRun(input: IngestInput, userId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("ingestion_runs")
    .insert({
      user_id: userId,
      template_id: input.templateId,
      input_type: input.inputType,
      source_url: input.sourceUrl ?? input.imageUrl ?? null,
      status: "running",
    })
    .select("*")
    .single();
  if (error) throw new Error(error.message);
  return data as { id: string };
}

async function completeRun(
  runId: string,
  status: "completed" | "failed",
  details: { error?: unknown; model?: unknown; totalTokens?: unknown }
) {
  const supabase = await createClient();
  await supabase
    .from("ingestion_runs")
    .update({
      status,
      error_message: status === "failed" ? String(details.error ?? "Ingestion failed") : null,
      model: typeof details.model === "string" ? details.model : null,
      token_count: typeof details.totalTokens === "number" ? details.totalTokens : null,
      completed_at: new Date().toISOString(),
    })
    .eq("id", runId);
}

export async function ingest(input: IngestInput) {
  const { supabase, user } = await requireUser();
  const run = await createRun(input, user.id);
  const template = getTemplate(input.templateId);

  try {
    let rawContent = input.rawText ?? "";
    let sourceUrl = input.sourceUrl ?? null;
    let result: ExtractionResult;

    if (input.inputType === "url") {
      if (!input.sourceUrl) throw new Error("sourceUrl is required");
      const page = await scrapeUrl(input.sourceUrl);
      rawContent = page.markdown || page.html || "";
      sourceUrl = page.url ?? input.sourceUrl;
      if (!rawContent.trim()) throw new Error("Crawler returned empty content");
      result = await extractStructuredRecord({ template, rawContent, sourceUrl, customSchema: input.customSchema });
    } else if (input.inputType === "image") {
      if (!input.imageUrl) throw new Error("imageUrl is required");
      result = await extractStructuredRecordFromImage({
        template,
        imageUrl: input.imageUrl,
        sourceUrl: input.imageUrl,
        rawContent: input.rawText ?? "Extract structured data from this image.",
        customSchema: input.customSchema,
      });
      sourceUrl = input.imageUrl;
      rawContent = input.rawText ?? `Image: ${input.imageUrl}`;
    } else {
      if (!rawContent.trim()) throw new Error("rawText is required");
      result = await extractStructuredRecord({ template, rawContent, sourceUrl, customSchema: input.customSchema });
    }

    const fingerprint = makeFingerprint(template.id, sourceUrl, result.record);
    const { data: existing } = await supabase
      .from("extracted_records")
      .select("id")
      .eq("user_id", user.id)
      .eq("fingerprint", fingerprint)
      .maybeSingle();

    if (existing) {
      await completeRun(run.id, "completed", result);
      return { status: "duplicate", runId: run.id, recordId: existing.id, record: result.record };
    }

    const { data, error } = await supabase
      .from("extracted_records")
      .insert({
        user_id: user.id,
        run_id: run.id,
        template_id: template.id,
        source_url: sourceUrl,
        raw_preview: rawContent.replace(/\s+/g, " ").slice(0, 600),
        record_json: result.record,
        fingerprint,
        confidence: typeof result.record.confidence === "number" ? result.record.confidence : null,
      })
      .select("id")
      .single();

    if (error) throw new Error(error.message);
    await completeRun(run.id, "completed", result);
    return { status: "inserted", runId: run.id, recordId: data.id, record: result.record };
  } catch (error) {
    await completeRun(run.id, "failed", { error: error instanceof Error ? error.message : String(error) });
    throw error;
  }
}
