import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "SchemaFlow | GLM Web Ingestion Demo",
  description: "Turn public URLs, raw text, and images into structured JSON records with GLM.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
