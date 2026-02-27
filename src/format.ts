import type { AgentResponse, RoundResult, Session } from "./types.js";

function formatResponse(resp: AgentResponse): string {
  const header = resp.error
    ? `**${resp.agentName}** (failed - ${resp.durationMs}ms)`
    : `**${resp.agentName}** (${resp.durationMs}ms)`;
  return `### ${header}\n\n${resp.content}`;
}

function formatRound(result: RoundResult): string {
  const parts = [`## Round ${result.round}`, ""];
  for (const resp of result.responses) {
    parts.push(formatResponse(resp));
    parts.push("");
  }
  return parts.join("\n");
}

export function formatRoundResults(session: Session, latestRound: RoundResult): string {
  const parts: string[] = [];

  parts.push(`# ${session.request.mode.charAt(0).toUpperCase() + session.request.mode.slice(1)}: ${session.request.topic}`);
  parts.push("");
  parts.push(formatRound(latestRound));

  const remaining = session.totalRounds - session.currentRound;
  if (remaining > 0 && session.request.participate) {
    parts.push("---");
    parts.push(
      `*${remaining} round(s) remaining. Share your perspective and call \`orchestrate_respond\` with session_id \`${session.id}\` to continue.*`
    );
  } else if (remaining > 0) {
    parts.push(`*${remaining} round(s) remaining...*`);
  }

  return parts.join("\n");
}

export function formatSynthesis(session: Session): string {
  const parts: string[] = [];

  parts.push(`# Synthesis: ${session.request.topic}`);
  parts.push("");

  for (const round of session.rounds) {
    parts.push(formatRound(round));
  }

  if (session.synthesis) {
    parts.push("## Synthesis");
    parts.push("");
    parts.push(session.synthesis);
  }

  return parts.join("\n");
}

export function formatQuickResults(session: Session): string {
  const parts: string[] = [];

  parts.push(`# Quick: ${session.request.topic}`);
  parts.push("");

  for (const round of session.rounds) {
    for (const resp of round.responses) {
      const header = resp.error
        ? `**${resp.agentName}** (failed - ${resp.durationMs}ms)`
        : `**${resp.agentName}** (${resp.durationMs}ms)`;
      parts.push(`### ${header}`);
      parts.push("");
      parts.push(resp.content);
      parts.push("");
    }
  }

  return parts.join("\n");
}

export function formatAgentList(statuses: { id: string; name: string; type: string; connected: boolean; error?: string }[]): string {
  if (statuses.length === 0) return "No agents configured.";

  const lines = statuses.map((s) => {
    const status = s.connected ? "ready" : s.error ? `error: ${s.error}` : "disconnected";
    return `- **${s.name}** (\`${s.id}\`, ${s.type}) — ${status}`;
  });

  return `# Agents\n\n${lines.join("\n")}`;
}
