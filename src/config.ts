import { readFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { ConfigFileSchema, type AgentConfig } from "./types.js";

const __dirname = dirname(fileURLToPath(import.meta.url));

export function loadConfig(): AgentConfig[] {
  const configPath = resolve(__dirname, "..", "agents.config.json");
  const raw = readFileSync(configPath, "utf-8");
  const parsed = ConfigFileSchema.parse(JSON.parse(raw));
  return parsed.agents;
}
