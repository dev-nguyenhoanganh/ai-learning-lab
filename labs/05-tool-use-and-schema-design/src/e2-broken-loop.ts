// E2 — Loop hỏng: gửi các history sai cấu trúc có chủ đích.
// Câu hỏi: API phản ứng thế nào với từng lỗi ghép cặp, và validator local (checkPairing) có đoán đúng không?
import Anthropic from "@anthropic-ai/sdk";
import { client, MODEL, runExperiment, THINKING_OFF } from "./client.ts";
import { HISTORY_CASES } from "./histories.ts";
import { checkPairing } from "./loop.ts";
import { ORDER_TOOLS } from "./tools.ts";

runExperiment(async () => {
  const rows: Record<string, string>[] = [];

  for (const c of HISTORY_CASES) {
    const local = checkPairing(c.messages);
    let api: string;
    let detail: string;

    try {
      // History có tool_use thì request vẫn phải khai báo `tools`.
      const res = await client.messages.create({
        model: MODEL,
        max_tokens: 200,
        ...THINKING_OFF,
        tools: ORDER_TOOLS,
        messages: c.messages,
      });
      api = "200";
      detail = `stop_reason=${res.stop_reason}, input_tokens=${res.usage.input_tokens}`;
    } catch (err) {
      // Chỉ bắt lỗi 400. Lỗi khác (401, 429, mạng) không phải đối tượng của thí nghiệm, nên ném tiếp.
      if (!(err instanceof Anthropic.BadRequestError)) throw err;
      api = String(err.status);
      detail = err.message;
    }

    rows.push({
      case: c.name,
      "docs nói": c.docsExpectation,
      "checkPairing()": local.length === 0 ? "ok" : "lỗi",
      API: api,
    });
    console.log(`--- ${c.name}: ${c.note}`);
    if (local.length) console.log(`    checkPairing: ${local.join(" | ")}`);
    console.log(`    API ${api}: ${detail}\n`);
  }

  console.table(rows);
});
