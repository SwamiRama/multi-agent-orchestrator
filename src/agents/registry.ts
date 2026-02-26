import type { AgentBackend } from "./base.js";
import type { AgentConfig, AgentStatus } from "../types.js";
import { McpAgent } from "./mcp-agent.js";
import { CliAgent } from "./cli-agent.js";

const agents = new Map<string, AgentBackend>();

function createBackend(config: AgentConfig): AgentBackend {
  switch (config.type) {
    case "mcp":
      return new McpAgent(config);
    case "cli":
      return new CliAgent(config);
    default:
      throw new Error(`Unsupported agent type: ${config.type}`);
  }
}

export function registerFromConfig(configs: AgentConfig[]): void {
  for (const config of configs) {
    if (agents.has(config.id)) continue;
    agents.set(config.id, createBackend(config));
  }
}

export function getAgent(id: string): AgentBackend | undefined {
  return agents.get(id);
}

export function listAgents(): AgentStatus[] {
  return Array.from(agents.values()).map((a) => a.getStatus());
}

export function getAgentsByIds(ids: string[]): AgentBackend[] {
  const result: AgentBackend[] = [];
  for (const id of ids) {
    const agent = agents.get(id);
    if (agent) result.push(agent);
  }
  return result;
}

export function getAllAgents(): AgentBackend[] {
  return Array.from(agents.values());
}

export async function disconnectAll(): Promise<void> {
  const promises = Array.from(agents.values()).map((a) => a.disconnect());
  await Promise.allSettled(promises);
}
