// E1 — Manual tool-use loop.
// Câu hỏi: một câu hỏi cần 2 loại tool (có phụ thuộc) và có 1 mã đơn không tồn tại
// thì loop chạy bao nhiêu turn, mỗi turn gửi gì, và input_tokens tăng ra sao?
// Chạy 2 biến thể: (a) mặc định (cho phép parallel) và (b) disable_parallel_tool_use: true.
import type Anthropic from "@anthropic-ai/sdk";
import { client, MODEL, runExperiment, THINKING_OFF } from "./client.ts";
import { describeMessages, nextAction, runToolCalls, toolUseBlocks } from "./loop.ts";
import { ORDER_TOOL_HANDLERS, ORDER_TOOLS } from "./tools.ts";

const SYSTEM = "Bạn là trợ lý chăm sóc khách hàng của một shop online. Trả lời bằng tiếng Việt, ngắn gọn.";
const PROMPT = "Các đơn A1001, A1002 và A9999 của tôi đang ở đâu, và khi nào giao tới?";

/** Chặn vòng lặp vô hạn nếu model cứ gọi tool mãi. Loop thật luôn cần một giới hạn như vậy. */
const MAX_TURNS = 8;

const VARIANTS: { name: string; toolChoice?: Anthropic.ToolChoice }[] = [
  { name: "(a) mặc định: cho phép parallel tool use" },
  { name: "(b) tool_choice: { type: 'auto', disable_parallel_tool_use: true }", toolChoice: { type: "auto", disable_parallel_tool_use: true } },
];

runExperiment(async () => {
  for (const { name, toolChoice } of VARIANTS) {
    console.log(`=== ${name} ===`);
    const messages: Anthropic.MessageParam[] = [{ role: "user", content: PROMPT }];
    const rows: Record<string, string | number>[] = [];
    let finalText = "";

    for (let turn = 1; turn <= MAX_TURNS; turn++) {
      // Mỗi turn là một request MỚI mang toàn bộ history: model không giữ trạng thái giữa các request.
      const res = await client.messages.create({
        model: MODEL,
        max_tokens: 1024,
        ...THINKING_OFF,
        system: SYSTEM,
        tools: ORDER_TOOLS,
        ...(toolChoice ? { tool_choice: toolChoice } : {}),
        messages,
      });

      // Giữ nguyên toàn bộ mảng content (text + tool_use), không chỉ phần text.
      messages.push({ role: "assistant", content: res.content });
      const calls = toolUseBlocks(res.content);
      rows.push({
        turn,
        stop_reason: res.stop_reason ?? "null",
        "tool calls": calls.map((c) => `${c.name}(${JSON.stringify(c.input)})`).join("; ") || "-",
        input_tokens: res.usage.input_tokens,
        output_tokens: res.usage.output_tokens,
      });

      const action = nextAction(res.stop_reason);
      if (action !== "run_tools") {
        finalText = res.content.map((b) => (b.type === "text" ? b.text : "")).join("");
        if (action === "abort") console.log(`Dừng loop vì stop_reason = ${res.stop_reason}`);
        break;
      }

      // Chạy đồng thời rồi gửi MỌI tool_result trong MỘT user message.
      const results = await runToolCalls(calls, ORDER_TOOL_HANDLERS);
      messages.push({ role: "user", content: results });
      if (turn === MAX_TURNS) {
        // History lúc này kết thúc bằng tool_result chưa có assistant turn đáp lại, nên không có câu trả lời cuối.
        // Muốn tiếp tục thì gửi thêm một request với history này; lab chủ động dừng để thấy giới hạn của loop.
        console.log(`Chạm MAX_TURNS = ${MAX_TURNS}, loop bị cắt. History kết thúc bằng tool_result, chưa có câu trả lời cuối.`);
      }
    }

    console.table(rows);
    console.log("History cuối cùng:");
    for (const line of describeMessages(messages)) console.log(`  ${line}`);
    console.log(`\nCâu trả lời cuối:\n${finalText || "(không có: loop dừng trước khi Claude trả lời)"}\n`);
  }
});
