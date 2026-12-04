// E3 — Schema ảnh hưởng thế nào tới hành vi của Claude.
// Phần 1: hai tool cùng chữ ký. Description mơ hồ và description có exclusion condition cho tỷ lệ chọn đúng khác nhau bao nhiêu?
// Phần 2: user không đưa mã đơn. order_id là required hay optional thì Claude bịa giá trị, hỏi lại, hay gọi tool thiếu tham số?
//
// Chỉ gửi request ĐẦU TIÊN của mỗi hội thoại và không chạy tool: ta chỉ quan sát quyết định của Claude.
import type Anthropic from "@anthropic-ai/sdk";
import { client, MODEL, runExperiment, THINKING_OFF } from "./client.ts";
import { toolUseBlocks } from "./loop.ts";
import { ORDER_ID_OPTIONAL_TOOL, ORDER_ID_REQUIRED_TOOL, SPECIFIC_TOOLS, VAGUE_TOOLS } from "./tools.ts";

/** Output không deterministic, nên chạy mỗi prompt nhiều lần. Đổi bằng $env:REPEAT. */
const REPEAT = parseRepeat(process.env.REPEAT);

/** REPEAT phải là số nguyên dương; giá trị như "abc" hay "0" sẽ làm thí nghiệm chạy rỗng và in 0/0. */
function parseRepeat(raw: string | undefined): number {
  if (raw === undefined || raw === "") return 2;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 1) {
    throw new Error(`REPEAT phải là số nguyên dương, nhận được "${raw}".`);
  }
  return n;
}

/** `search` = đơn hàng, `lookup` = hồ sơ khách hàng, `null` = không nên gọi tool nào. */
const SELECTION_PROMPTS: { text: string; expected: "search" | "lookup" | null }[] = [
  { text: "Đơn A1001 đang ở đâu rồi?", expected: "search" },
  { text: "Email của khách hàng Nguyễn Văn An là gì?", expected: "lookup" },
  { text: "Tuần này có đơn nào bị hoàn trả không?", expected: "search" },
  { text: "Khách mã C-17 đăng ký số điện thoại nào?", expected: "lookup" },
  { text: "Đơn A1002 gồm những món gì?", expected: "search" },
  { text: "Cảm ơn shop nhé!", expected: null },
];

async function firstTurn(tools: Anthropic.Tool[], text: string) {
  const res = await client.messages.create({
    model: MODEL,
    max_tokens: 512,
    ...THINKING_OFF,
    tools,
    messages: [{ role: "user", content: text }],
  });
  const textOut = res.content.map((b) => (b.type === "text" ? b.text : "")).join("").replace(/\s+/g, " ").trim();
  return { calls: toolUseBlocks(res.content), text: textOut };
}

async function partSelection() {
  console.log(`=== Phần 1: chọn tool (REPEAT = ${REPEAT}) ===`);
  const summary: Record<string, string>[] = [];

  for (const [version, tools] of [
    ["vague", VAGUE_TOOLS],
    ["specific", SPECIFIC_TOOLS],
  ] as const) {
    const rows: Record<string, string>[] = [];
    let correct = 0;
    let total = 0;

    for (const { text, expected } of SELECTION_PROMPTS) {
      const picks: string[] = [];
      for (let i = 0; i < REPEAT; i++) {
        const { calls } = await firstTurn(tools, text);
        const names = [...new Set(calls.map((c) => c.name))];
        // Đúng khi tập tool được gọi chính xác là {expected}; gọi cả hai tool hay không gọi gì đều tính là sai (trừ khi expected = null).
        const ok = expected === null ? names.length === 0 : names.length === 1 && names[0] === expected;
        if (ok) correct++;
        total++;
        picks.push(`${names.join("+") || "(none)"}${ok ? "" : " ✗"}`);
      }
      rows.push({ prompt: text, expected: expected ?? "(none)", picks: picks.join(", ") });
    }

    console.log(`\n--- ${version} ---`);
    console.table(rows);
    summary.push({ version, "chọn đúng": `${correct}/${total}` });
  }

  console.table(summary);
}

async function partRequired() {
  console.log(`\n=== Phần 2: order_id required hay optional (REPEAT = ${REPEAT + 1}) ===`);
  const prompt = "Đơn hàng của tôi đang ở đâu rồi?";
  const rows: Record<string, string>[] = [];

  for (const [version, tool] of [
    ["required", ORDER_ID_REQUIRED_TOOL],
    ["optional", ORDER_ID_OPTIONAL_TOOL],
  ] as const) {
    for (let i = 0; i < REPEAT + 1; i++) {
      const { calls, text } = await firstTurn([tool], prompt);
      const input = calls[0]?.input as Record<string, unknown> | undefined;
      let behavior: string;
      if (!calls.length) behavior = "không gọi tool (trả lời bằng text)";
      else if (typeof input?.order_id === "string" && input.order_id !== "") behavior = `gọi tool, order_id = "${input.order_id}"`;
      else behavior = `gọi tool KHÔNG có order_id: ${JSON.stringify(input)}`;
      rows.push({ version, run: String(i + 1), behavior, text: text.slice(0, 80) || "-" });
    }
  }

  console.table(rows);
}

runExperiment(async () => {
  await partSelection();
  await partRequired();
});
