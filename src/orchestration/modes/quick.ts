import type { ModeStrategy } from "../../types.js";

const CONTEXT_CHAR_LIMIT = 12_000;

function truncate(text: string, limit: number): string {
  if (text.length <= limit) return text;
  return text.slice(0, limit) + "\n...(truncated)";
}

export const quickMode: ModeStrategy = {
  skipSynthesis: true,

  buildPrompt({ topic, context, systemPrompt }) {
    const parts: string[] = [];

    if (systemPrompt) {
      parts.push(systemPrompt);
      parts.push("");
    }

    parts.push(topic);

    if (context) {
      parts.push("");
      parts.push(truncate(context, CONTEXT_CHAR_LIMIT));
    }

    return parts.join("\n");
  },

  buildSynthesisPrompt() {
    return "";
  },
};
