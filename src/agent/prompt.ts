import { readFileSync } from "fs";
import { dirname, join } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));

export function loadSystemPrompt(): string {
  const path = join(__dirname, "../../prompts/system.md");
  return readFileSync(path, "utf-8");
}
