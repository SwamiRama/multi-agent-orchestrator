import { spawn } from "node:child_process";
import type { AgentBackend } from "./base.js";
import type { AgentConfig, AgentStatus } from "../types.js";

export class CliAgent implements AgentBackend {
  readonly config: AgentConfig;
  private lastError?: string;

  constructor(config: AgentConfig) {
    this.config = config;
  }

  async send(prompt: string, options?: { timeout?: number }): Promise<string> {
    const timeout = options?.timeout ?? this.config.timeout;
    const command = this.config.cliCommand!;
    const inputMode = this.config.cliInputMode ?? "arg";
    const baseArgs = this.config.cliArgs ?? [];

    const args = inputMode === "arg" ? [...baseArgs, prompt] : [...baseArgs];

    return new Promise<string>((resolve, reject) => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeout);

      const child = spawn(command, args, {
        signal: controller.signal,
        env: { ...process.env, ...this.config.env },
        stdio: [inputMode === "stdin" ? "pipe" : "ignore", "pipe", "pipe"],
      });

      let stdout = "";
      let stderr = "";

      child.stdout?.on("data", (data: Buffer) => {
        stdout += data.toString();
      });
      child.stderr?.on("data", (data: Buffer) => {
        stderr += data.toString();
      });

      if (inputMode === "stdin" && child.stdin) {
        child.stdin.write(prompt);
        child.stdin.end();
      }

      child.on("error", (err) => {
        clearTimeout(timer);
        this.lastError = err.message;
        reject(new Error(`CLI agent "${this.config.id}" error: ${err.message}`));
      });

      child.on("close", (code) => {
        clearTimeout(timer);
        if (code !== 0) {
          const errMsg = stderr.trim() || `Exit code ${code}`;
          this.lastError = errMsg;
          reject(new Error(`CLI agent "${this.config.id}" failed: ${errMsg}`));
          return;
        }
        this.lastError = undefined;
        resolve(stdout.trim() || "(empty response)");
      });
    });
  }

  async disconnect(): Promise<void> {
    // CLI agents are stateless — nothing to disconnect
  }

  getStatus(): AgentStatus {
    return {
      id: this.config.id,
      name: this.config.name,
      type: this.config.type,
      connected: true, // CLI agents are always "available"
      error: this.lastError,
    };
  }
}
