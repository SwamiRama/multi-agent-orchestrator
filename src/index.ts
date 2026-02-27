import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { loadConfig } from "./config.js";
import { registerFromConfig, listAgents, disconnectAll } from "./agents/registry.js";
import { startCleanup, stopCleanup } from "./sessions.js";
import { orchestrate, orchestrateRespond } from "./orchestration/engine.js";
import { formatAgentList } from "./format.js";

const server = new McpServer({
  name: "multi-agent-orchestrator",
  version: "0.1.0",
});

server.tool("list_agents", "List all configured agents and their connection status", {}, async () => {
  const statuses = listAgents();
  return { content: [{ type: "text", text: formatAgentList(statuses) }] };
});

server.tool(
  "orchestrate",
  "Start a multi-agent orchestration (debate, review, analysis)",
  {
    mode: z.enum(["debate", "review", "quick"]).describe("Orchestration mode: debate (multi-round discussion), review (independent parallel reviews), quick (single-round, no synthesis)"),
    topic: z.string().describe("The topic or question to discuss"),
    agents: z.array(z.string()).optional().describe("Agent IDs to use (defaults to all)"),
    rounds: z.number().min(1).max(10).optional().describe("Number of rounds (default 2)"),
    participate: z.boolean().optional().describe("Whether Claude participates between rounds (default true)"),
    systemPrompt: z.string().optional().describe("Custom system prompt for agents"),
    context: z.string().optional().describe("Additional context to provide to agents"),
  },
  async (params) => {
    const isQuick = params.mode === "quick";
    const result = await orchestrate({
      mode: params.mode,
      topic: params.topic,
      agents: params.agents,
      rounds: isQuick ? 1 : params.rounds,
      participate: isQuick ? false : (params.participate ?? true),
      systemPrompt: params.systemPrompt,
      context: params.context,
    });
    return { content: [{ type: "text", text: result }] };
  }
);

server.tool(
  "orchestrate_respond",
  "Continue an interactive orchestration with Claude's response",
  {
    session_id: z.string().describe("Session ID from the orchestrate call"),
    response: z.string().describe("Claude's perspective/response to the previous round"),
  },
  async (params) => {
    const result = await orchestrateRespond(params.session_id, params.response);
    return { content: [{ type: "text", text: result }] };
  }
);

async function main() {
  // Load agent configs and register backends
  const configs = loadConfig();
  registerFromConfig(configs);
  startCleanup();

  const transport = new StdioServerTransport();
  await server.connect(transport);

  // Cleanup on exit
  const shutdown = async () => {
    stopCleanup();
    await disconnectAll();
    process.exit(0);
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

main().catch((err) => {
  console.error("Fatal:", err);
  process.exit(1);
});
