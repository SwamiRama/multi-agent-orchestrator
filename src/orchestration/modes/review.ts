import type { ModeStrategy, RoundResult } from "../../types.js";

const CONTEXT_CHAR_LIMIT = 12_000;

function truncate(text: string, limit: number): string {
  if (text.length <= limit) return text;
  return text.slice(0, limit) + "\n...(truncated)";
}

function formatAllResponses(rounds: RoundResult[]): string {
  const parts: string[] = [];
  for (const round of rounds) {
    for (const resp of round.responses) {
      const label = resp.error ? `${resp.agentName} (error)` : resp.agentName;
      parts.push(`[${label}]:\n${resp.content}`);
    }
  }
  return truncate(parts.join("\n\n"), CONTEXT_CHAR_LIMIT);
}

export const reviewMode: ModeStrategy = {
  buildPrompt({ topic, round, context, systemPrompt, claudeResponse }) {
    const parts: string[] = [];

    if (systemPrompt) {
      parts.push(systemPrompt);
      parts.push("");
    }

    parts.push("You are an independent reviewer. Review the following for issues.");
    parts.push(`Topic: ${topic}`);
    parts.push("");

    if (context) {
      parts.push("Content to review:");
      parts.push(truncate(context, CONTEXT_CHAR_LIMIT));
      parts.push("");
    }

    if (round > 1 && claudeResponse) {
      parts.push("Claude flagged the following areas for deeper review:");
      parts.push(truncate(claudeResponse, 4000));
      parts.push("");
    }

    parts.push(
      "List: (1) issues found, (2) severity (critical/warning/info), (3) specific recommendations."
    );

    return parts.join("\n");
  },

  buildSynthesisPrompt({ topic, rounds, context }) {
    const parts: string[] = [];

    parts.push("Consolidate the following independent reviews into a single report.");
    parts.push(`Topic: ${topic}`);
    parts.push("");

    if (context) {
      parts.push("Original content:");
      parts.push(truncate(context, CONTEXT_CHAR_LIMIT));
      parts.push("");
    }

    parts.push("Reviews:");
    parts.push(formatAllResponses(rounds));
    parts.push("");
    parts.push(
      "Provide: (1) deduplicated findings ranked by severity (critical first), (2) action items."
    );

    return parts.join("\n");
  },
};
