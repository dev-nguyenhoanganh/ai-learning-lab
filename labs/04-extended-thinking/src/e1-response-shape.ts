// E1: response trông thế nào khi model suy luận?
// Cùng một prompt, chạy 3 cấu hình:
//   1. không đặt `display` (xem mặc định của model)
//   2. display: "summarized"
//   3. thinking: { type: "disabled" } (Haiku 5.5 chấp nhận ở effort high; Opus 5.5 trả 400)
import Anthropic from "@anthropic-ai/sdk";
import { client, MODEL, runExperiment, timed } from "./client.ts";
import { describeBlocks, extractText, thinkingTokens } from "./blocks.ts";
import { HARD_TASK, parseAnswer } from "./tasks.ts";

type Variant = { label: string; thinking?: Anthropic.ThinkingConfigParam };

const VARIANTS: Variant[] = [
  { label: "default display", thinking: { type: "adaptive" } },
  { label: "summarized", thinking: { type: "adaptive", display: "summarized" } },
  { label: "disabled", thinking: { type: "disabled" } },
];

async function main() {
  console.log(`Model: ${MODEL} | effort: high | task: ${HARD_TASK.name}\n`);

  for (const v of VARIANTS) {
    console.log(`=== ${v.label} ===`);
    try {
      const { result: res, ms } = await timed(() =>
        client.messages.create({
          model: MODEL,
          max_tokens: 16000,
          thinking: v.thinking,
          output_config: { effort: "high" },
          messages: [{ role: "user", content: HARD_TASK.prompt }],
        }),
      );

      console.log("stop_reason:", res.stop_reason, `| ${ms} ms`);
      console.table(describeBlocks(res.content));

      // Cái bẫy `content[0].text`: ép kiểu để TypeScript cho phép viết sai, đúng như code JS thường gặp.
      const first = res.content[0] as { text?: string } | undefined;
      console.log("content[0].type     =", res.content[0]?.type);
      console.log("content[0].text     =", JSON.stringify(first?.text));
      console.log("extractText() đuôi  =", JSON.stringify(extractText(res.content).slice(-60)));

      const thinking = res.content.find((b) => b.type === "thinking");
      if (thinking?.type === "thinking" && thinking.thinking) {
        console.log("thinking (200 ký tự đầu):", JSON.stringify(thinking.thinking.slice(0, 200)));
      }

      const answer = parseAnswer(extractText(res.content));
      console.log("answer:", answer, "| đúng:", HARD_TASK.grade(answer));
      console.log("usage:", {
        input_tokens: res.usage.input_tokens,
        output_tokens: res.usage.output_tokens,
        thinking_tokens: thinkingTokens(res.usage),
      });
    } catch (err) {
      if (err instanceof Anthropic.BadRequestError) {
        console.log(`HTTP ${err.status}:`, err.message);
      } else {
        throw err;
      }
    }
    console.log();
  }
}

runExperiment(main);
