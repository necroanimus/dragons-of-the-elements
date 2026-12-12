import type { CompleteOptions, LlmProvider } from "@/lib/gm/llm";
import { openaiChatCompletion } from "@/lib/gm/openai-chat";
import type { ChatMessage } from "@/lib/types";

const DEFAULT_MODEL = "gemini-3.5-flash-lite";

export class GeminiProvider implements LlmProvider {
  id = "gemini" as const;
  readonly label: string;
  readonly model: string;

  constructor(private readonly apiKey: string) {
    this.model = process.env.GEMINI_MODEL?.trim() || DEFAULT_MODEL;
    this.label = `Gemini · ${this.model}`;
  }

  complete(messages: ChatMessage[], options?: CompleteOptions) {
    return openaiChatCompletion({
      name: "Gemini",
      url: "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
      apiKey: this.apiKey,
      model: this.model,
      messages,
      options,
    });
  }
}
