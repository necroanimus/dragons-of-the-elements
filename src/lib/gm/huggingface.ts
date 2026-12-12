import type { CompleteOptions, LlmProvider } from "@/lib/gm/llm";
import { extractCompletionText, openaiChatCompletion } from "@/lib/gm/openai-chat";
import type { ChatMessage } from "@/lib/types";

export { extractCompletionText };

export class HuggingFaceProvider implements LlmProvider {
  id = "huggingface" as const;
  readonly label: string;
  private readonly model: string;
  private readonly baseUrl: string;

  constructor(private readonly token: string) {
    this.model = process.env.HF_MODEL?.trim() || "meta-llama/Llama-3.1-8B-Instruct:cheapest";
    this.baseUrl = (process.env.HF_BASE_URL?.trim() || "https://router.huggingface.co/v1").replace(/\/$/, "");
    this.label = `Hugging Face · ${this.model}`;
  }

  complete(messages: ChatMessage[], options?: CompleteOptions) {
    return openaiChatCompletion({
      name: "Hugging Face",
      url: `${this.baseUrl}/chat/completions`,
      apiKey: this.token,
      model: this.model,
      messages,
      options,
    });
  }
}
