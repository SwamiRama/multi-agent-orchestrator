import { z } from "zod";

export const AgentType = z.enum(["mcp", "cli", "api"]);
export type AgentType = z.infer<typeof AgentType>;

export const AgentConfigSchema = z.object({
  id: z.string(),
  name: z.string(),
  type: AgentType,
  // MCP agent fields
  command: z.string().optional(),
  args: z.array(z.string()).optional(),
  env: z.record(z.string()).optional(),
  mcpTool: z.string().optional(),
  mcpPromptField: z.string().optional(),
  mcpToolArgs: z.record(z.unknown()).optional(),
  // CLI agent fields
  cliCommand: z.string().optional(),
  cliArgs: z.array(z.string()).optional(),
  cliInputMode: z.enum(["arg", "stdin"]).optional(),
  // Common
  timeout: z.number().default(120000),
});
export type AgentConfig = z.infer<typeof AgentConfigSchema>;

export const ConfigFileSchema = z.object({
  agents: z.array(AgentConfigSchema),
});

export type AgentStatus = {
  id: string;
  name: string;
  type: AgentType;
  connected: boolean;
  error?: string;
};

export const OrchestrationMode = z.enum(["debate", "review", "quick"]);
export type OrchestrationMode = z.infer<typeof OrchestrationMode>;

export type OrchestrationRequest = {
  mode: OrchestrationMode;
  topic: string;
  agents?: string[];
  rounds?: number;
  participate?: boolean;
  systemPrompt?: string;
  context?: string;
};

export type AgentResponse = {
  agentId: string;
  agentName: string;
  content: string;
  durationMs: number;
  error?: string;
};

export type RoundResult = {
  round: number;
  responses: AgentResponse[];
};

export type Session = {
  id: string;
  request: OrchestrationRequest;
  rounds: RoundResult[];
  currentRound: number;
  totalRounds: number;
  agentIds: string[];
  synthesis?: string;
  createdAt: number;
  updatedAt: number;
};

export type ModeStrategy = {
  skipSynthesis?: boolean;

  buildPrompt(params: {
    topic: string;
    round: number;
    totalRounds: number;
    previousRounds: RoundResult[];
    agentId: string;
    agentName: string;
    systemPrompt?: string;
    context?: string;
    claudeResponse?: string;
  }): string;

  buildSynthesisPrompt(params: {
    topic: string;
    rounds: RoundResult[];
    context?: string;
  }): string;
};
