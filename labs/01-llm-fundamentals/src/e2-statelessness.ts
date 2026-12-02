// E2 — Statelessness: model không nhớ gì giữa các request.
// Câu hỏi: (1) không gửi lịch sử thì model có biết tên không?
//          (2) gửi lại lịch sử thì input_tokens thay đổi thế nào qua từng lượt?
import type Anthropic from "@anthropic-ai/sdk";
import { client, MODEL, runExperiment, THINKING_OFF } from "./client.ts";
import { appendExchange, extractText } from "./messages.ts";

const SYSTEM = "Trả lời bằng tiếng Việt, tối đa 2 câu.";

const TURNS = [
  "Chào bạn, tôi tên là An và tôi làm frontend developer.",
  "Tên tôi là gì?",
  "Đánh vần ngược tên tôi.",
  "Tóm tắt cuộc trò chuyện này trong 1 câu.",
];

async function ask(messages: Anthropic.MessageParam[]) {
  return client.messages.create({
    model: MODEL,
    max_tokens: 300,
    ...THINKING_OFF,
    system: SYSTEM,
    messages,
  });
}

runExperiment(async () => {
  // Phần 1 — Đối chứng: gửi câu hỏi lượt 2 MỘT MÌNH, không kèm lịch sử.
  const alone = await ask([{ role: "user", content: TURNS[1] }]);
  console.log("=== Phần 1: hỏi 'Tên tôi là gì?' KHÔNG kèm lịch sử ===");
  console.log(`input_tokens=${alone.usage.input_tokens}`);
  console.log(`${extractText(alone.content)}\n`);

  // Phần 2 — Ứng dụng tự giữ lịch sử và gửi lại toàn bộ ở mỗi lượt.
  console.log("=== Phần 2: gửi lại toàn bộ lịch sử ở mỗi lượt ===");
  let history: Anthropic.MessageParam[] = [];
  const rows = [];

  for (const [i, userText] of TURNS.entries()) {
    const res = await ask([...history, { role: "user", content: userText }]);
    const answer = extractText(res.content);
    console.log(`[lượt ${i + 1}] user: ${userText}\n          claude: ${answer}`);

    rows.push({
      turn: i + 1,
      "messages gửi đi": history.length + 1,
      input_tokens: res.usage.input_tokens,
      output_tokens: res.usage.output_tokens,
    });
    history = appendExchange(history, userText, res.content);
  }

  console.log();
  console.table(rows);
});
