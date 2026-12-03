import { z } from "zod";
import { ToolDefinition, ToolResult } from "./types.js";

export class ToolRegistry {
  private tools = new Map<string, ToolDefinition<any>>();

  register<T extends z.ZodTypeAny>(tool: ToolDefinition<T>): void {
    this.tools.set(tool.name, tool as ToolDefinition<any>);
  }

  get(name: string): ToolDefinition | undefined {
    return this.tools.get(name);
  }

  getAll(): ToolDefinition[] {
    return Array.from(this.tools.values());
  }

  async execute(name: string, rawArgs: unknown): Promise<ToolResult> {
    const tool = this.tools.get(name);
    if (!tool) {
      return { success: false, error: `เครื่องมือ "${name}" ไม่มีอยู่ในระบบ` };
    }
    const parseResult = tool.schema.safeParse(rawArgs);
    if (!parseResult.success) {
      return {
        success: false,
        error: `พารามิเตอร์ไม่ถูกต้อง: ${parseResult.error.message}`,
      };
    }
    try {
      const data = await tool.handler(parseResult.data);
      return data;
    } catch (err) {
      return {
        success: false,
        error: err instanceof Error ? err.message : "เกิดข้อผิดพลาดที่ไม่ทราบสาเหตุ",
      };
    }
  }
}
