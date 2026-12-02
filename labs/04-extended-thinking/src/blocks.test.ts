// Test offline: không cần API key. Chạy bằng `npm test`.
// cspell:ignore BCFEAD AABCDE
import { test } from "node:test";
import assert from "node:assert/strict";
import type Anthropic from "@anthropic-ai/sdk";
import { assistantTurn, extractText, naiveReasoningBlocks, reasoningBlocks, thinkingTokens } from "./blocks.ts";
import { allSolutions, EASY_TASK, HARD_TASK, parseAnswer } from "./tasks.ts";

// Fixture có hình dạng giống một response tool-use có thinking.
// Chuỗi signature/data là giả: test chỉ kiểm tra logic xử lý block.
const content = [
  { type: "thinking", thinking: "", signature: "sig-1" },
  { type: "redacted_thinking", data: "encrypted-blob" },
  { type: "text", text: "Let me check. ", citations: null },
  { type: "tool_use", id: "toolu_1", name: "get_weather", input: { city: "Hanoi" }, caller: { type: "direct" } },
] as unknown as Anthropic.ContentBlock[];

test("content[0] is not the answer when thinking is on; extractText filters by type", () => {
  assert.equal(content[0].type, "thinking");
  assert.equal((content[0] as { text?: string }).text, undefined);
  assert.equal(extractText(content), "Let me check. ");
});

test("filtering only type === 'thinking' silently drops redacted_thinking", () => {
  assert.equal(naiveReasoningBlocks(content).length, 1);
  assert.deepEqual(
    reasoningBlocks(content).map((b) => b.type),
    ["thinking", "redacted_thinking"],
  );
});

test("assistantTurn passes back every block unchanged and in order", () => {
  const turn = assistantTurn(content);
  assert.equal(turn.role, "assistant");
  assert.equal(turn.content, content); // cùng tham chiếu: không copy, không lọc
});

test("thinkingTokens reads output_tokens_details and tolerates its absence", () => {
  assert.equal(thinkingTokens({ output_tokens_details: { thinking_tokens: 312 } } as Anthropic.Usage), 312);
  assert.equal(thinkingTokens({ output_tokens_details: null } as Anthropic.Usage), null);
});

test("parseAnswer takes the last ANSWER line and strips markdown", () => {
  assert.equal(parseAnswer("ANSWER: ABCDEF\nwait\n**ANSWER: BCFEAD**"), "BCFEAD");
  assert.equal(parseAnswer("ANSWER: bug."), "bug");
  assert.equal(parseAnswer("no answer here"), null);
});

test("the seating puzzle has exactly one solution and the grader accepts only it", () => {
  const solutions = allSolutions();
  assert.equal(solutions.length, 1);
  assert.equal(HARD_TASK.grade(solutions[0]), true);
  assert.equal(HARD_TASK.grade("ABCDEF"), false);
  assert.equal(HARD_TASK.grade("AABCDE"), false);
  assert.equal(HARD_TASK.grade(null), false);
});

test("easy task grader is case-insensitive", () => {
  assert.equal(EASY_TASK.grade("Bug"), true);
  assert.equal(EASY_TASK.grade("feature"), false);
});
