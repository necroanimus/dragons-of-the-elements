import { chunkText } from "@/lib/library/text";

const ALLOWED = new Set(["txt", "md", "pdf"]);

export function fileExtension(name: string) {
  const match = name.toLowerCase().match(/\.([a-z0-9]+)$/);
  return match?.[1] ?? "";
}

export function acceptedDocument(name: string, size: number) {
  const extension = fileExtension(name);
  if (!ALLOWED.has(extension)) return "Upload a .txt, .md, or .pdf file.";
  if (size > 1_500_000) return "That file is over 1.5 MB. Split it and try a smaller piece.";
  if (size < 1) return "That file is empty.";
  return null;
}

export async function textFromDocument(name: string, bytes: Uint8Array) {
  const extension = fileExtension(name);
  if (extension === "txt" || extension === "md") {
    return new TextDecoder("utf-8", { fatal: false }).decode(bytes);
  }
  const { extractText, getDocumentProxy } = await import("unpdf");
  const pdf = await getDocumentProxy(bytes);
  const extracted = await extractText(pdf, { mergePages: true });
  const text = Array.isArray(extracted.text) ? extracted.text.join("\n") : extracted.text;
  return text ?? "";
}

export function documentChunks(name: string, text: string) {
  return chunkText(text).map((body, index) => ({
    title: `${name} · part ${index + 1}`,
    body,
  }));
}
