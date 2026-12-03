import readline from "readline";
import { createToolRegistry } from "./tools/index.js";
import { AgentLoop } from "./agent/loop.js";
import { closePool } from "./db/connection.js";

async function main() {
  console.log("╔══════════════════════════════════════════╗");
  console.log("║  ผู้ช่วยบันทึกบัญชี (Accounting Agent)      ║");
  console.log("║  Ollama + MySQL | พิมพ์ 'exit' เพื่อออก  ║");
  console.log("╚══════════════════════════════════════════╝");
  console.log();

  const registry = createToolRegistry();
  const loop = new AgentLoop(registry);
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  const ask = (q: string): Promise<string> =>
    new Promise((resolve) => rl.question(q, resolve));

  let running = true;

  process.on("SIGINT", async () => {
    console.log("\n\n🛑 กำลังปิดระบบ...");
    running = false;
    rl.close();
    await closePool();
    process.exit(0);
  });

  while (running) {
    const input = await ask("คุณ: ");
    if (input.trim().toLowerCase() === "exit") break;
    if (input.trim().toLowerCase() === "reset") {
      loop.reset();
      console.log("Agent: 🔄 รีเซ็ตสถานะเรียบร้อย\n");
      continue;
    }

    console.log("Agent: ");
    for await (const msg of loop.run(input)) {
      if (msg.role === "assistant") {
        console.log(msg.content);
      } else if (msg.role === "tool") {
        const result = msg.tool_result;
        if (result?.success) {
          console.log("  → เครื่องมือสำเร็จ:", JSON.stringify(result.data, null, 2));
        } else {
          console.log("  → เครื่องมือล้มเหลว:", result?.error);
        }
      }
    }
    console.log();
  }

  rl.close();
  await closePool();
  console.log("👋 ลาก่อน");
}

main().catch(async (err) => {
  console.error("Fatal error:", err);
  await closePool();
  process.exit(1);
});
