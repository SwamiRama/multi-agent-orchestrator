import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import type { AgentBackend } from "./base.js";
import type { AgentConfig, AgentStatus } from "../types.js";

export class McpAgent implements AgentBackend {
  readonly config: AgentConfig;
  private client: Client | null = null;
  private transport: StdioClientTransport | null = null;
  private connected = false;
  private lastError?: string;
  private availableTools: string[] = [];

  constructor(config: AgentConfig) {
    this.config = config;
  }

  private async connect(): Promise<void> {
    if (this.connected && this.client) return;

    try {
      this.transport = new StdioClientTransport({
        command: this.config.command!,
        args: this.config.args,
        env: {
          ...process.env,
          ...this.config.env,
        } as Record<string, string>,
      });

      this.client = new Client({
        name: `multi-agent-${this.config.id}`,
        version: "0.1.0",
      });

      await this.client.connect(this.transport);

      const { tools } = await this.client.listTools();
      this.availableTools = tools.map((t) => t.name);

      if (this.config.mcpTool && !this.availableTools.includes(this.config.mcpTool)) {
        throw new Error(
          `Tool "${this.config.mcpTool}" not found. Available: ${this.availableTools.join(", ")}`
        );
      }

      this.connected = true;
      this.lastError = undefined;
    } catch (err) {
      this.connected = false;
      this.lastError = err instanceof Error ? err.message : String(err);
      throw err;
    }
  }

  async send(prompt: string, options?: { timeout?: number }): Promise<string> {
    await this.connect();

    const toolName = this.config.mcpTool!;
    const promptField = this.config.mcpPromptField ?? "prompt";
    const args = {
      ...this.config.mcpToolArgs,
      [promptField]: prompt,
    };

    const timeout = options?.timeout ?? this.config.timeout;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeout);

    try {
      const result = await this.client!.callTool(
        { name: toolName, arguments: args },
        undefined,
        { signal: controller.signal, timeout },
      );

      if (result.isError) {
        throw new Error(`Tool error: ${JSON.stringify(result.content)}`);
      }

      const textParts = (result.content as Array<{ type: string; text?: string }>)
        .filter((c) => c.type === "text")
        .map((c) => c.text ?? "");

      return textParts.join("\n") || "(empty response)";
    } finally {
      clearTimeout(timer);
    }
  }

  async disconnect(): Promise<void> {
    if (this.client) {
      try {
        await this.client.close();
      } catch {
        // ignore close errors
      }
    }
    this.client = null;
    this.transport = null;
    this.connected = false;
  }

  getStatus(): AgentStatus {
    return {
      id: this.config.id,
      name: this.config.name,
      type: this.config.type,
      connected: this.connected,
      error: this.lastError,
    };
  }
}
