import type { AgentConfig, AgentStatus } from "../types.js";

export interface AgentBackend {
  readonly config: AgentConfig;
  send(prompt: string, options?: { timeout?: number }): Promise<string>;
  disconnect(): Promise<void>;
  getStatus(): AgentStatus;
}
