import { z } from "zod";

export type ToolResult = {
  success: boolean;
  data?: Record<string, unknown>;
  error?: string;
};

export type ToolHandler<T extends z.ZodTypeAny> = (
  args: z.infer<T>
) => Promise<ToolResult>;

export type ToolDefinition<T extends z.ZodTypeAny = z.ZodTypeAny> = {
  name: string;
  description: string;
  schema: T;
  handler: ToolHandler<T>;
};
