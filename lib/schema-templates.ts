export type TemplateId = "job-intel" | "product-monitor" | "custom";

export interface SchemaTemplate {
  id: TemplateId;
  name: string;
  description: string;
  fieldGuide: string;
  sampleText: string;
  sampleUrl: string;
}

export const SCHEMA_TEMPLATES: SchemaTemplate[] = [
  {
    id: "job-intel",
    name: "Job Intel",
    description: "Extract structured hiring intelligence from job posts and careers pages.",
    sampleUrl: "https://www.ycombinator.com/companies/airbnb/jobs",
    fieldGuide: `Return JSON with:
{
  "record_type": "job",
  "title": string | null,
  "company": string | null,
  "location": string | null,
  "remote_status": "remote" | "hybrid" | "onsite" | "unknown",
  "salary": string | null,
  "seniority": string | null,
  "skills": string[],
  "apply_url": string | null,
  "deadline": string | null,
  "summary": string | null,
  "confidence": number
}`,
    sampleText:
      "Senior Growth Engineer at Atlas Labs. Remote-friendly role based in Berlin or London. Requires React, TypeScript, experimentation, SQL, and product analytics. Salary range EUR 85k-120k. Apply at https://example.com/jobs/growth-engineer by May 20.",
  },
  {
    id: "product-monitor",
    name: "Product Monitor",
    description: "Extract product, price, availability, and specification data from product pages.",
    sampleUrl: "https://store.google.com/product/pixel_8a",
    fieldGuide: `Return JSON with:
{
  "record_type": "product",
  "product_name": string | null,
  "brand": string | null,
  "price": string | null,
  "currency": string | null,
  "availability": string | null,
  "specs": string[],
  "product_url": string | null,
  "image_url": string | null,
  "summary": string | null,
  "confidence": number
}`,
    sampleText:
      "Nimbus Bottle Pro by Northline. Price: $39.99. In stock. 950ml insulated stainless steel bottle, leakproof lid, dishwasher safe cap, charcoal black color. Product page: https://example.com/products/nimbus-bottle-pro.",
  },
  {
    id: "custom",
    name: "Custom Schema",
    description: "Paste your own fields or JSON shape and let GLM extract into that structure.",
    sampleUrl: "https://example.com",
    fieldGuide: "Use the user-provided schema exactly. Return strict JSON and include confidence if possible.",
    sampleText:
      "Paste arbitrary content here, then describe the JSON fields you want GLM to extract.",
  },
];

export function getTemplate(id: string): SchemaTemplate {
  return SCHEMA_TEMPLATES.find((template) => template.id === id) ?? SCHEMA_TEMPLATES[0];
}
