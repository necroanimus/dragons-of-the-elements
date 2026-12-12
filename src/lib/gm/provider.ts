import { GeminiProvider } from "@/lib/gm/gemini";
import { GroqProvider } from "@/lib/gm/groq";
import { HuggingFaceProvider } from "@/lib/gm/huggingface";
import type { CompleteOptions, LlmProvider } from "@/lib/gm/llm";
import { MockProvider } from "@/lib/gm/mock";
import type { ChatMessage } from "@/lib/types";

export type { CompleteOptions, LlmProvider } from "@/lib/gm/llm";

const NO_KEYS = "no GEMINI_API_KEY, GROQ_API_KEY, or HF_TOKEN";

/** Gemini, then Groq, then Hugging Face, then the local mock. Missing keys are skipped. */
export function providerChain(): LlmProvider[] {
  const chain: LlmProvider[] = [];
  const gemini = process.env.GEMINI_API_KEY?.trim();
  if (gemini) chain.push(new GeminiProvider(gemini));
  const groq = process.env.GROQ_API_KEY?.trim();
  if (groq) chain.push(new GroqProvider(groq));
  const huggingface = process.env.HF_TOKEN?.trim();
  if (huggingface) chain.push(new HuggingFaceProvider(huggingface));
  chain.push(new MockProvider(chain.length ? "the providers ahead of it failed" : NO_KEYS));
  return chain;
}

export async function completeWithChain(
  chain: LlmProvider[],
  messages: ChatMessage[],
  options?: CompleteOptions,
) {
  const failures: string[] = [];
  for (const provider of chain) {
    if (provider.id === "mock") {
      const text = await provider.complete(messages, options);
      const reason = failures.length
        ? failures.join("; ")
        : provider instanceof MockProvider
          ? provider.reason
          : "local stand-in";
      return { text, provider, mockedBecause: reason as string | undefined };
    }
    try {
      const text = await provider.complete(messages, options);
      if (!text.trim()) throw new Error(`${provider.label} returned an empty completion`);
      return { text, provider, mockedBecause: undefined as string | undefined };
    } catch (error) {
      const reason = error instanceof Error ? error.message.replace(/\s+/g, " ").slice(0, 180) : "the model request failed";
      failures.push(reason);
    }
  }
  throw new Error("The provider chain was empty");
}

export function describeVoice(provider: LlmProvider, mockedBecause?: string) {
  if (provider.id === "mock") {
    const reason = mockedBecause?.trim();
    return {
      providerId: "mock" as const,
      providerLabel: reason ? `Mock GM (${reason})` : provider.label,
    };
  }
  return { providerId: provider.id, providerLabel: provider.label };
}
