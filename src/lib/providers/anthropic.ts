import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { withRetry } from "./retry";

let _client: Anthropic | null = null;

export function anthropicClient(): Anthropic {
  if (_client) return _client;
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new Error("ANTHROPIC_API_KEY is not set");
  _client = new Anthropic({ apiKey, maxRetries: 0 });
  return _client;
}

export async function anthropicAsk(opts: {
  model: string;
  prompt: string;
  system?: string;
}): Promise<string> {
  return withRetry(async () => {
    const res = await anthropicClient().messages.create({
      model: opts.model,
      max_tokens: 2048,
      temperature: 0.4,
      ...(opts.system ? { system: opts.system } : {}),
      messages: [{ role: "user", content: opts.prompt }],
    });
    const block = res.content.find((b) => b.type === "text");
    return block && block.type === "text" ? block.text.trim() : "";
  }, { label: `anthropic/${opts.model}` });
}

export async function anthropicJson<T>(opts: {
  model: string;
  system: string;
  prompt: string;
  schema: z.ZodType<T>;
  schemaName: string;
}): Promise<T> {
  const jsonSchema = z.toJSONSchema(opts.schema, { target: "draft-7" }) as Record<string, unknown>;
  delete jsonSchema.$schema;

  return withRetry(async () => {
    const res = await anthropicClient().messages.create({
      model: opts.model,
      max_tokens: 8192,
      temperature: 0.4,
      system: `${opts.system}\n\nReturn your answer by calling the \`emit_${opts.schemaName}\` tool with a single argument matching the provided schema. Do not write anything else.`,
      tools: [
        {
          name: `emit_${opts.schemaName}`,
          description: `Emit the structured ${opts.schemaName} payload.`,
          input_schema: jsonSchema as Anthropic.Tool.InputSchema,
        },
      ],
      tool_choice: { type: "tool", name: `emit_${opts.schemaName}` },
      messages: [{ role: "user", content: opts.prompt }],
    });
    const toolUse = res.content.find((b) => b.type === "tool_use");
    if (!toolUse || toolUse.type !== "tool_use") {
      throw new Error(`Anthropic did not return a tool_use block for ${opts.schemaName}`);
    }
    const parsed = opts.schema.safeParse(toolUse.input);
    if (!parsed.success) {
      throw new Error(
        `Anthropic returned an output that does not match ${opts.schemaName}: ${parsed.error.message.slice(0, 200)}`
      );
    }
    return parsed.data;
  }, { label: `anthropic-json/${opts.schemaName}` });
}
