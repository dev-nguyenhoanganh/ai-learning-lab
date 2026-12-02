// E3 — Token counting: "4 ký tự/token" có đúng cho mọi văn bản không?
// Dùng POST /v1/messages/count_tokens: đếm input token mà không sinh output.
import type Anthropic from "@anthropic-ai/sdk";
import { client, MODEL, runExperiment, THINKING_OFF } from "./client.ts";
import { charsPerToken } from "./messages.ts";

// Cùng một nội dung, hai ngôn ngữ, cộng một đoạn code.
const SAMPLES: Record<string, string> = {
  english:
    "A large language model reads text as tokens. The context window is a fixed budget " +
    "that includes the system prompt, the whole conversation, and the generated output.",
  vietnamese:
    "Mô hình ngôn ngữ lớn đọc văn bản dưới dạng token. Context window là một ngân sách cố định " +
    "bao gồm system prompt, toàn bộ hội thoại và phần output được sinh ra.",
  typescript:
    "export function sum(values: number[]): number {\n  return values.reduce((acc, v) => acc + v, 0);\n}",
};

const SYSTEM = "Bạn là trợ lý giải thích khái niệm AI cho frontend developer. Trả lời ngắn gọn.";

async function count(text: string, system?: string): Promise<number> {
  const params: Anthropic.MessageCountTokensParams = {
    model: MODEL,
    ...THINKING_OFF,
    messages: [{ role: "user", content: text }],
  };
  if (system) params.system = system;
  const res = await client.messages.countTokens(params);
  return res.input_tokens;
}

runExperiment(async () => {
  // Phần 1 — Tỷ lệ ký tự/token theo loại văn bản.
  console.log("=== Phần 1: ký tự/token theo loại văn bản ===");
  const rows = [];
  for (const [name, text] of Object.entries(SAMPLES)) {
    const tokens = await count(text);
    rows.push({
      sample: name,
      chars: [...text].length,
      input_tokens: tokens,
      "chars/token": charsPerToken(text, tokens),
      "ước lượng 4 chars/token": Math.round([...text].length / 4),
    });
  }
  console.table(rows);

  // Phần 2 — System prompt cũng là input token.
  console.log("\n=== Phần 2: system prompt có tính token không? ===");
  const without = await count(SAMPLES.vietnamese);
  const withSystem = await count(SAMPLES.vietnamese, SYSTEM);
  console.table({ "không system": without, "có system": withSystem, "chênh lệch": withSystem - without });

  // Phần 3 — count_tokens so với usage.input_tokens của một request thật (max_tokens: 1 để rẻ nhất).
  console.log("\n=== Phần 3: count_tokens vs usage.input_tokens ===");
  const real = await client.messages.create({
    model: MODEL,
    max_tokens: 1,
    ...THINKING_OFF,
    system: SYSTEM,
    messages: [{ role: "user", content: SAMPLES.vietnamese }],
  });
  console.table({
    count_tokens: withSystem,
    "usage.input_tokens": real.usage.input_tokens,
    stop_reason: real.stop_reason,
  });
});
