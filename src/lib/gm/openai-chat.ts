import type { CompleteOptions } from "@/lib/gm/llm";
import type { ChatMessage } from "@/lib/types";

export function extractCompletionText(data: unknown) {
  if (!data || typeof data !== "object") throw new Error("The model returned an unreadable body");
  const choices = (data as { choices?: unknown }).choices;
  if (!Array.isArray(choices) || !choices[0] || typeof choices[0] !== "object") {
    throw new Error("The model returned no choices");
  }
  const content = (choices[0] as { message?: { content?: unknown } }).message?.content;
  if (typeof content === "string" && content.trim()) return content;
  if (Array.isArray(content)) {
    const text = content
      .map((part) => {
        if (typeof part === "string") return part;
        if (part && typeof part === "object" && "text" in part && typeof part.text === "string") return part.text;
        return "";
      })
      .join("");
    if (text.trim()) return text;
  }
  throw new Error("The model returned no completion text");
}

/** OpenAI-compatible chat completion. Callers name the host so errors stay readable. */
export async function openaiChatCompletion(input: {
  name: string;
  url: string;
  apiKey: string;
  model: string;
  messages: ChatMessage[];
  options?: CompleteOptions;
}) {
  let response: Response;
  try {
    response = await fetch(input.url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${input.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: input.model,
        messages: input.messages,
        max_tokens: input.options?.maxTokens ?? 700,
        temperature: input.options?.temperature ?? 0.85,
      }),
      signal: AbortSignal.timeout(22_000),
    });
  } catch (error) {
    const detail = error instanceof Error ? error.message : "request failed";
    throw new Error(`${input.name} request failed (${detail.replace(/\s+/g, " ").slice(0, 120)})`);
  }
  if (!response.ok) {
    if (response.status === 429) throw new Error(`${input.name} rate-limited the request (HTTP 429)`);
    if (response.status === 401) throw new Error(`${input.name} rejected the key (HTTP 401)`);
    if (response.status === 402) throw new Error(`${input.name} has no credits (HTTP 402)`);
    throw new Error(`${input.name} HTTP ${response.status}`);
  }
  return extractCompletionText(await response.json());
}
