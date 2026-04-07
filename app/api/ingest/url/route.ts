import { NextResponse } from "next/server";
import { z } from "zod";
import { ingest } from "@/lib/ingestion";

const BodySchema = z.object({
  templateId: z.string(),
  sourceUrl: z.string().url(),
  customSchema: z.string().optional(),
});

export async function POST(request: Request) {
  try {
    const body = BodySchema.parse(await request.json());
    const result = await ingest({ inputType: "url", ...body });
    return NextResponse.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "URL ingestion failed";
    return NextResponse.json({ error: message }, { status: message === "Unauthorized" ? 401 : 500 });
  }
}
