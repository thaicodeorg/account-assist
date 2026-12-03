import OpenAI from "openai";
import { config } from "../config/index.js";
import { loadSystemPrompt } from "./prompt.js";
import { StateMachine } from "./state.js";
import { ToolRegistry } from "../tools/registry.js";
import { AgentContext } from "./types.js";

export interface LoopMessage {
  role: "user" | "assistant" | "system" | "tool";
  content: string;
  tool_call?: { name: string; parameters: Record<string, unknown> };
  tool_result?: { success: boolean; data?: unknown; error?: string };
}

export class AgentLoop {
  private client: OpenAI;
  private stateMachine: StateMachine;
  private registry: ToolRegistry;
  private systemPrompt: string;
  private history: LoopMessage[] = [];

  constructor(registry: ToolRegistry, initialContext?: AgentContext) {
    this.client = new OpenAI({
      baseURL: config.ollamaBaseUrl,
      apiKey: "ollama",
      timeout: config.ollamaTimeoutMs,
    });
    this.registry = registry;
    this.stateMachine = new StateMachine(initialContext ?? { state: "idle" });
    this.systemPrompt = loadSystemPrompt();
  }

  async *run(userInput: string): AsyncGenerator<LoopMessage, void, unknown> {
    this.history.push({ role: "user", content: userInput });

    let maxTurns = config.maxTurns;
    while (maxTurns-- > 0) {
      const messages = this.buildMessages();

      const completion = await this.client.chat.completions.create({
        model: config.ollamaModel,
        messages: messages as any,
        temperature: 0.3,
        max_tokens: 2048,
      });

      const content = completion.choices[0]?.message?.content ?? "";

      let parsed: {
        thought?: string;
        action?: { tool: string | null; parameters?: Record<string, unknown> } | null;
        response?: string | null;
      };

      try {
        parsed = JSON.parse(content);
      } catch {
        parsed = { response: content };
      }

      if (parsed.action?.tool && parsed.action.tool !== "null") {
        const toolName = parsed.action.tool;
        const params = parsed.action.parameters ?? {};

        if (!this.stateMachine.canCall(toolName)) {
          const msg: LoopMessage = {
            role: "assistant",
            content: `ขั้นตอนปัจจุบัน: ${this.stateMachine.requiredNextAction} ไม่สามารถเรียกใช้ "${toolName}" ได้ในขณะนี้`,
          };
          this.history.push(msg);
          yield msg;
          break;
        }

        const assistantMsg: LoopMessage = {
          role: "assistant",
          content: parsed.thought ?? `เรียกใช้ ${toolName}`,
          tool_call: { name: toolName, parameters: params },
        };
        this.history.push(assistantMsg);
        yield assistantMsg;

        const result = await this.registry.execute(toolName, params);

        const toolMsg: LoopMessage = {
          role: "tool",
          content: JSON.stringify(result),
          tool_result: result,
        };
        this.history.push(toolMsg);
        yield toolMsg;

        this.handleStateTransition(toolName, result);
        continue;
      }

      const finalMsg: LoopMessage = {
        role: "assistant",
        content: parsed.response ?? parsed.thought ?? content,
      };
      this.history.push(finalMsg);
      yield finalMsg;
      break;
    }

    if (maxTurns <= 0) {
      const msg: LoopMessage = {
        role: "assistant",
        content: "⚠️ จำนวนรอบการทำงานเกินขีดจำกัด (max 10 turns) กรุณาเริ่มต้นใหม่",
      };
      this.history.push(msg);
      yield msg;
    }
  }

  private buildMessages(): Array<{ role: string; content: string }> {
    const msgs = [{ role: "system", content: this.systemPrompt }];
    for (const h of this.history) {
      if (h.role === "tool") {
        msgs.push({ role: "user", content: `ผลลัพธ์เครื่องมือ: ${h.content}` });
      } else {
        msgs.push({ role: h.role, content: h.content });
      }
    }
    return msgs;
  }

  private handleStateTransition(
    toolName: string,
    result: { success: boolean; data?: Record<string, unknown> }
  ): void {
    if (!result.success) return;

    switch (toolName) {
      case "extract_invoice":
        this.stateMachine.transition({ type: "EXTRACT", invoiceId: result.data?.invoiceId as string });
        break;
      case "self_check": {
        const params = this.history[this.history.length - 2].tool_call?.parameters as any;
        const checkType = params?.checkType;
        const passed = result.data?.passed as boolean;
        if (checkType === "invoice") {
          this.stateMachine.transition({ type: passed ? "CHECK_INVOICE_PASSED" : "CHECK_INVOICE_FAILED" });
        } else {
          this.stateMachine.transition({ type: passed ? "CHECK_JOURNAL_PASSED" : "CHECK_JOURNAL_FAILED" });
        }
        break;
      }
      case "create_journal_entry":
        this.stateMachine.transition({ type: "CREATE_JOURNAL", entryId: result.data?.entryId as string });
        break;
      case "submit_for_approval":
        this.stateMachine.transition({ type: "USER_CONFIRMED" });
        break;
    }
  }

  get context(): AgentContext {
    return this.stateMachine.context;
  }

  reset(): void {
    this.stateMachine = new StateMachine({ state: "idle" });
    this.history = [];
  }
}
