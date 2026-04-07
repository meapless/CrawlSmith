import OpenAI from "openai";
import type { ChatCompletionMessageParam } from "openai/resources/chat/completions";
import type { SchemaTemplate } from "@/lib/schema-templates";

const glm = new OpenAI({
  apiKey: process.env.GLM_API_KEY ?? "missing-glm-api-key",
  baseURL: process.env.GLM_BASE_URL ?? "https://api.z.ai/api/coding/paas/v4",
});

export interface ExtractionInput {
  template: SchemaTemplate;
  rawContent?: string;
  sourceUrl?: string | null;
  customSchema?: string | null;
  imageUrl?: string | null;
}

export interface ExtractionResult {
  record: Record<string, unknown>;
  rawResponse: string;
  model: string;
  totalTokens?: number;
}

function buildPrompt(input: ExtractionInput) {
  const schemaGuide =
    input.template.id === "custom" && input.customSchema?.trim()
      ? input.customSchema.trim()
      : input.template.fieldGuide;

  return `You are SchemaFlow, a GLM-powered data extraction agent.

Task:
- Decide whether the supplied content contains useful data for the selected schema.
- Extract only facts supported by the source.
- Return ONLY valid JSON.
- Preserve uncertainty with null or empty arrays.
- Include a numeric confidence between 0 and 1.
- Include "is_relevant": false and "reason" if the source is not useful for the schema.

Selected schema:
${input.template.name}

Schema instructions:
${schemaGuide}

Source URL:
${input.sourceUrl ?? "unknown"}

Raw content:
${input.rawContent ?? ""}`;
}

export async function extractStructuredRecord(
  input: ExtractionInput
): Promise<ExtractionResult> {
  const model = process.env.GLM_MODEL ?? "glm-5.1";
  const response = await glm.chat.completions.create({
    model,
    messages: [{ role: "user", content: buildPrompt(input) }],
    response_format: { type: "json_object" },
    temperature: 0.1,
  });
  const rawResponse = response.choices[0]?.message?.content ?? "{}";
  return {
    record: JSON.parse(rawResponse) as Record<string, unknown>,
    rawResponse,
    model,
    totalTokens: response.usage?.total_tokens,
  };
}

export async function extractStructuredRecordFromImage(
  input: ExtractionInput & { imageUrl: string }
): Promise<ExtractionResult> {
  const model = process.env.GLM_VISION_MODEL ?? "glm-4v-plus";
  const messages: ChatCompletionMessageParam[] = [
    {
      role: "user",
      content: [
        { type: "text", text: buildPrompt(input) },
        { type: "image_url", image_url: { url: input.imageUrl } },
      ],
    },
  ];

  const response = await glm.chat.completions.create({
    model,
    messages,
    response_format: { type: "json_object" },
    temperature: 0.1,
  });
  const rawResponse = response.choices[0]?.message?.content ?? "{}";
  return {
    record: JSON.parse(rawResponse) as Record<string, unknown>,
    rawResponse,
    model,
    totalTokens: response.usage?.total_tokens,
  };
}
