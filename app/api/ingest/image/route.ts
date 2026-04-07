import { NextResponse } from "next/server";
import { z } from "zod";
import { ingest } from "@/lib/ingestion";

const BodySchema = z.object({
  templateId: z.string(),
  imageUrl: z.string().url(),
  rawText: z.string().optional(),
  customSchema: z.string().optional(),
});

export async function POST(request: Request) {
  try {
    const body = BodySchema.parse(await request.json());
    const result = await ingest({ inputType: "image", ...body });
    return NextResponse.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Image ingestion failed";
    return NextResponse.json({ error: message }, { status: message === "Unauthorized" ? 401 : 500 });
  }
}
