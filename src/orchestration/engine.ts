import { v4 as uuidv4 } from "uuid";
import type {
  OrchestrationRequest,
  AgentResponse,
  RoundResult,
  Session,
  ModeStrategy,
} from "../types.js";
import type { AgentBackend } from "../agents/base.js";
import { getAgent, getAllAgents, getAgentsByIds } from "../agents/registry.js";
import { createSession, updateSession, getSession } from "../sessions.js";
import { debateMode } from "./modes/debate.js";
import { reviewMode } from "./modes/review.js";
import { quickMode } from "./modes/quick.js";
import { formatRoundResults, formatSynthesis, formatQuickResults } from "../format.js";

function getStrategy(mode: string): ModeStrategy {
  switch (mode) {
    case "debate":
      return debateMode;
    case "review":
      return reviewMode;
    case "quick":
      return quickMode;
    default:
      throw new Error(`Unknown mode: ${mode}`);
  }
}

function resolveAgents(request: OrchestrationRequest): AgentBackend[] {
  if (request.agents && request.agents.length > 0) {
    return getAgentsByIds(request.agents);
  }
  return getAllAgents();
}

async function runRound(
  session: Session,
  strategy: ModeStrategy,
  agents: AgentBackend[],
  claudeResponse?: string
): Promise<RoundResult> {
  const round = session.currentRound + 1;

  const promises = agents.map(async (agent): Promise<AgentResponse> => {
    const start = Date.now();
    try {
      const prompt = strategy.buildPrompt({
        topic: session.request.topic,
        round,
        totalRounds: session.totalRounds,
        previousRounds: session.rounds,
        agentId: agent.config.id,
        agentName: agent.config.name,
        systemPrompt: session.request.systemPrompt,
        context: session.request.context,
        claudeResponse,
      });

      const content = await agent.send(prompt, { timeout: agent.config.timeout });
      return {
        agentId: agent.config.id,
        agentName: agent.config.name,
        content,
        durationMs: Date.now() - start,
      };
    } catch (err) {
      return {
        agentId: agent.config.id,
        agentName: agent.config.name,
        content: `Error: ${err instanceof Error ? err.message : String(err)}`,
        durationMs: Date.now() - start,
        error: err instanceof Error ? err.message : String(err),
      };
    }
  });

  const responses = await Promise.allSettled(promises);
  const results = responses.map((r) =>
    r.status === "fulfilled"
      ? r.value
      : {
          agentId: "unknown",
          agentName: "Unknown",
          content: `Promise rejected: ${r.reason}`,
          durationMs: 0,
          error: String(r.reason),
        }
  );

  const roundResult: RoundResult = { round, responses: results };
  session.rounds.push(roundResult);
  session.currentRound = round;
  updateSession(session);

  return roundResult;
}

async function runSynthesis(
  session: Session,
  strategy: ModeStrategy,
  agents: AgentBackend[]
): Promise<string> {
  // Use the first available agent for synthesis
  const synthesizer = agents[0];
  if (!synthesizer) return "No agents available for synthesis.";

  const prompt = strategy.buildSynthesisPrompt({
    topic: session.request.topic,
    rounds: session.rounds,
    context: session.request.context,
  });

  try {
    const result = await synthesizer.send(prompt);
    session.synthesis = result;
    updateSession(session);
    return result;
  } catch (err) {
    const msg = `Synthesis failed: ${err instanceof Error ? err.message : String(err)}`;
    session.synthesis = msg;
    updateSession(session);
    return msg;
  }
}

export async function orchestrate(request: OrchestrationRequest): Promise<string> {
  const strategy = getStrategy(request.mode);
  const agents = resolveAgents(request);

  if (agents.length === 0) {
    return "No agents available. Check agent configuration with `list_agents`.";
  }

  const totalRounds = request.rounds ?? 2;
  const session: Session = {
    id: uuidv4(),
    request,
    rounds: [],
    currentRound: 0,
    totalRounds,
    agentIds: agents.map((a) => a.config.id),
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };

  createSession(session);

  // Run first round
  const roundResult = await runRound(session, strategy, agents);

  if (request.participate) {
    // Interactive: return after first round and wait for Claude's response
    return formatRoundResults(session, roundResult);
  }

  // Non-interactive: run all rounds
  for (let i = 1; i < totalRounds; i++) {
    await runRound(session, strategy, agents);
  }

  if (strategy.skipSynthesis) {
    return formatQuickResults(session);
  }

  await runSynthesis(session, strategy, agents);
  return formatSynthesis(session);
}

export async function orchestrateRespond(
  sessionId: string,
  claudeResponse: string
): Promise<string> {
  const session = getSession(sessionId);
  if (!session) {
    return `Session "${sessionId}" not found or expired.`;
  }

  const strategy = getStrategy(session.request.mode);
  const agents = getAgentsByIds(session.agentIds);

  if (agents.length === 0) {
    return "No agents available for this session.";
  }

  if (session.currentRound >= session.totalRounds) {
    if (strategy.skipSynthesis) return formatQuickResults(session);
    await runSynthesis(session, strategy, agents);
    return formatSynthesis(session);
  }

  // Run next round with Claude's response as context
  const roundResult = await runRound(session, strategy, agents, claudeResponse);

  if (session.currentRound >= session.totalRounds) {
    if (strategy.skipSynthesis) return formatQuickResults(session);
    await runSynthesis(session, strategy, agents);
    return formatSynthesis(session);
  }

  return formatRoundResults(session, roundResult);
}
