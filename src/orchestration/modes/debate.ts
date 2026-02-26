import type { ModeStrategy, RoundResult } from "../../types.js";

const CONTEXT_CHAR_LIMIT = 12_000;

function truncate(text: string, limit: number): string {
  if (text.length <= limit) return text;
  return text.slice(0, limit) + "\n...(truncated)";
}

function formatPreviousRounds(rounds: RoundResult[]): string {
  if (rounds.length === 0) return "";

  const parts: string[] = [];
  for (const round of rounds) {
    parts.push(`--- Round ${round.round} ---`);
    for (const resp of round.responses) {
      const label = resp.error ? `${resp.agentName} (error)` : resp.agentName;
      parts.push(`[${label}]: ${resp.content}`);
    }
  }
  return truncate(parts.join("\n\n"), CONTEXT_CHAR_LIMIT);
}

export const debateMode: ModeStrategy = {
  buildPrompt({ topic, round, totalRounds, previousRounds, agentName, systemPrompt, context, claudeResponse }) {
    const parts: string[] = [];

    if (systemPrompt) {
      parts.push(systemPrompt);
      parts.push("");
    }

    parts.push(`You are "${agentName}" participating in a structured debate.`);
    parts.push(`Topic: ${topic}`);
    parts.push(`This is round ${round} of ${totalRounds}.`);
    parts.push("");

    if (context) {
      parts.push("Context:");
      parts.push(truncate(context, CONTEXT_CHAR_LIMIT));
      parts.push("");
    }

    if (previousRounds.length > 0) {
      parts.push("Previous discussion:");
      parts.push(formatPreviousRounds(previousRounds));
      parts.push("");
    }

    if (claudeResponse) {
      parts.push("Claude's perspective on the previous round:");
      parts.push(truncate(claudeResponse, 4000));
      parts.push("");
    }

    if (round === 1) {
      parts.push("Share your initial perspective on this topic. Be specific and substantive.");
    } else {
      parts.push(
        "Consider the other perspectives shared so far. Build on, challenge, or refine the arguments. Add new insights where possible."
      );
    }

    return parts.join("\n");
  },

  buildSynthesisPrompt({ topic, rounds, context }) {
    const parts: string[] = [];

    parts.push("Synthesize the following multi-agent debate into a clear summary.");
    parts.push(`Topic: ${topic}`);
    parts.push("");

    if (context) {
      parts.push("Original context:");
      parts.push(truncate(context, CONTEXT_CHAR_LIMIT));
      parts.push("");
    }

    parts.push("Full discussion:");
    parts.push(formatPreviousRounds(rounds));
    parts.push("");
    parts.push(
      "Provide: (1) key points of agreement, (2) key points of disagreement, (3) a balanced conclusion."
    );

    return parts.join("\n");
  },
};
