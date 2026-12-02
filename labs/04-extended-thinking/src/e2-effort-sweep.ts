// E2: effort thay đổi gì? Chạy 2 task × 3 mức effort, mỗi ô REPEATS lần (mặc định 1).
// Đo thinking tokens, output tokens, latency và đúng/sai (chấm bằng code).
import { client, MODEL, runExperiment, timed } from "./client.ts";
import { extractText, thinkingTokens } from "./blocks.ts";
import { EASY_TASK, HARD_TASK, parseAnswer } from "./tasks.ts";

const EFFORTS = ["low", "medium", "high"] as const;
const REPEATS = Number(process.env.REPEATS ?? 1);

async function main() {
  console.log(`Model: ${MODEL} | repeats: ${REPEATS}\n`);
  const rows: Record<string, unknown>[] = [];

  for (const task of [EASY_TASK, HARD_TASK]) {
    for (const effort of EFFORTS) {
      for (let i = 0; i < REPEATS; i++) {
        const { result: res, ms } = await timed(() =>
          client.messages.create({
            model: MODEL,
            max_tokens: 16000,
            thinking: { type: "adaptive" },
            output_config: { effort },
            messages: [{ role: "user", content: task.prompt }],
          }),
        );
        const answer = parseAnswer(extractText(res.content));
        rows.push({
          task: task.name,
          effort,
          thinking_blocks: res.content.filter((b) => b.type === "thinking").length,
          thinking_tokens: thinkingTokens(res.usage),
          output_tokens: res.usage.output_tokens,
          ms,
          answer,
          correct: task.grade(answer),
          stop: res.stop_reason,
        });
        console.log(`done: ${task.name} / ${effort} #${i + 1}`);
      }
    }
  }

  console.log();
  console.table(rows);
}

runExperiment(main);
