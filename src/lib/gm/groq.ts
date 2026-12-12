import type { CompleteOptions, LlmProvider } from "@/lib/gm/llm";
import { openaiChatCompletion } from "@/lib/gm/openai-chat";
import type { ChatMessage } from "@/lib/types";

const DEFAULT_MODEL = "openai/gpt-oss-120b";

export class GroqProvider implements LlmProvider {
  id = "groq" as const;
  readonly label: string;
  readonly model: string;

  constructor(private readonly apiKey: string) {
    this.model = process.env.GROQ_MODEL?.trim() || DEFAULT_MODEL;
    this.label = `Groq · ${this.model}`;
  }

  complete(messages: ChatMessage[], options?: CompleteOptions) {
    return openaiChatCompletion({
      name: "Groq",
      url: "https://api.groq.com/openai/v1/chat/completions",
      apiKey: this.apiKey,
      model: this.model,
      messages,
      options,
    });
  }
}
