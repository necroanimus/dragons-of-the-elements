import type { ChatMessage } from "@/lib/types";

export type CompleteOptions = {
  maxTokens?: number;
  temperature?: number;
};

export type ProviderId = "gemini" | "groq" | "huggingface" | "mock";

/** One step in the free-tier chain. Replace a class, or add one, in providerChain. */
export interface LlmProvider {
  id: ProviderId;
  label: string;
  complete(messages: ChatMessage[], options?: CompleteOptions): Promise<string>;
}
