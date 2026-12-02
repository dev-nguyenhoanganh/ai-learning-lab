// E1 — Response anatomy: cùng một prompt, 3 cách kết thúc, đều HTTP 200.
// Câu hỏi: chỉ nhìn HTTP status thì có biết output dùng được không?
import type Anthropic from "@anthropic-ai/sdk";
import { client, MODEL, runExperiment, THINKING_OFF } from "./client.ts";
import { extractText, isTruncated } from "./messages.ts";

const PROMPT =
  "Liệt kê 6 hành tinh đầu tiên của Hệ Mặt Trời theo thứ tự từ trong ra ngoài. " +
  "Mỗi dòng một hành tinh, đánh số dạng '1.', '2.', ... kèm một câu mô tả ngắn.";

const VARIANTS: { name: string; params: Partial<Anthropic.MessageCreateParamsNonStreaming> }[] = [
  { name: "(a) bình thường", params: { max_tokens: 1024 } },
  { name: "(b) max_tokens: 20", params: { max_tokens: 20 } },
  { name: "(c) stop_sequences: ['4.']", params: { max_tokens: 1024, stop_sequences: ["4."] } },
];

runExperiment(async () => {
  for (const { name, params } of VARIANTS) {
    const res = await client.messages.create({
      model: MODEL,
      max_tokens: 1024,
      ...THINKING_OFF,
      ...params,
      messages: [{ role: "user", content: PROMPT }],
    });

    console.log(`=== ${name} ===`);
    console.table({
      id: res.id,
      "content block types": res.content.map((b) => b.type).join(", "),
      stop_reason: res.stop_reason,
      stop_sequence: res.stop_sequence ?? "null",
      "usage.input_tokens": res.usage.input_tokens,
      "usage.output_tokens": res.usage.output_tokens,
      "isTruncated()": isTruncated(res.stop_reason),
    });
    console.log(`${extractText(res.content)}\n`);
  }
});
