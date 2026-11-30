// E3: carry-back rule trong tool loop.
// Bước 1: một request khiến model gọi tool `get_weather`, và response phải có thinking block.
// Bước 2: gửi tool_result theo 3 biến thể của lượt assistant:
//   (a) intact   - gửi lại nguyên `content`
//   (b) stripped - bỏ hết thinking/redacted_thinking
//   (c) tampered - sửa 1 ký tự trong `signature`
import Anthropic from "@anthropic-ai/sdk";
import { client, MODEL, runExperiment } from "./client.ts";
import { assistantTurn, describeBlocks, extractText, reasoningBlocks } from "./blocks.ts";

// Cùng `tools` và cùng `thinking` cho mọi request trong một turn:
// đổi một trong hai giữa chừng là đổi luôn biến đang đo.
const TOOLS: Anthropic.Tool[] = [
  {
    name: "get_weather",
    description: "Get the current weather for a city. Returns temperature in Celsius and conditions.",
    strict: true,
    input_schema: {
      type: "object",
      properties: { city: { type: "string", description: "City name, e.g. Hanoi" } },
      required: ["city"],
      additionalProperties: false,
    },
  },
];
const BASE = {
  model: MODEL,
  max_tokens: 16000,
  thinking: { type: "adaptive", display: "summarized" },
  output_config: { effort: "high" },
  tools: TOOLS,
} satisfies Partial<Anthropic.MessageCreateParamsNonStreaming>;

const USER: Anthropic.MessageParam = {
  role: "user",
  content:
    "Should I bring an umbrella in Hanoi today? Use the get_weather tool, then answer in one sentence.",
};

// Kết quả tool giả lập: lab chỉ đo hành vi API, không cần dữ liệu thời tiết thật.
const fakeWeather = (city: string) => JSON.stringify({ city, temp_c: 27, conditions: "light rain" });

async function firstTurn(maxTries = 3) {
  for (let i = 1; i <= maxTries; i++) {
    const res = await client.messages.create({ ...BASE, messages: [USER] });
    const hasThinking = reasoningBlocks(res.content).length > 0;
    const toolUse = res.content.find((b): b is Anthropic.ToolUseBlock => b.type === "tool_use");
    console.log(`Lần ${i}: stop_reason=${res.stop_reason}, thinking=${hasThinking}, tool_use=${!!toolUse}`);
    if (hasThinking && toolUse) return { res, toolUse };
  }
  // Adaptive thinking không đảm bảo luôn có thinking block. Không có block thì biến thể (b), (c) vô nghĩa.
  throw new Error("Không có response nào vừa có thinking block vừa có tool_use. Chạy lại, hoặc xem README › Failure cases.");
}

async function main() {
  console.log(`Model: ${MODEL}\n`);
  const { res, toolUse } = await firstTurn();
  console.table(describeBlocks(res.content));

  const toolResult: Anthropic.MessageParam = {
    role: "user",
    content: [
      { type: "tool_result", tool_use_id: toolUse.id, content: fakeWeather((toolUse.input as { city: string }).city) },
    ],
  };

  const tampered = res.content.map((b) =>
    b.type === "thinking"
      ? { ...b, signature: (b.signature[0] === "A" ? "B" : "A") + b.signature.slice(1) }
      : b,
  );

  const variants: Array<[string, Anthropic.MessageParam]> = [
    ["(a) intact", assistantTurn(res.content)],
    ["(b) stripped", assistantTurn(res.content.filter((b) => !reasoningBlocks([b]).length))],
    ["(c) tampered", assistantTurn(tampered)],
  ];

  for (const [label, assistant] of variants) {
    console.log(`\n=== ${label} ===`);
    try {
      const next = await client.messages.create({ ...BASE, messages: [USER, assistant, toolResult] });
      console.log("OK | stop_reason:", next.stop_reason);
      console.log("text:", JSON.stringify(extractText(next.content)));
    } catch (err) {
      if (err instanceof Anthropic.BadRequestError) {
        console.log(`HTTP ${err.status}:`, err.message);
      } else {
        throw err;
      }
    }
  }
}

runExperiment(main);
