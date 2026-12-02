// Test offline: không cần API key. Chạy bằng `npm test`.
import { test } from "node:test";
import assert from "node:assert/strict";
import type Anthropic from "@anthropic-ai/sdk";
import { appendExchange, charsPerToken, extractText, isTruncated } from "./messages.ts";

// Fixture có hình dạng giống content của một response thật.
// Chuỗi signature là giả: test chỉ kiểm tra logic xử lý block.
const content = [
  { type: "thinking", thinking: "", signature: "sig-1" },
  { type: "text", text: "Xin chào ", citations: null },
  { type: "text", text: "An.", citations: null },
] as unknown as Anthropic.ContentBlock[];

test("extractText joins every text block and skips other block types", () => {
  assert.equal(extractText(content), "Xin chào An.");
  assert.equal(extractText([]), "");
});

test("isTruncated: only max_tokens and model_context_window_exceeded mean a cut-off output", () => {
  assert.equal(isTruncated("max_tokens"), true);
  assert.equal(isTruncated("model_context_window_exceeded"), true);
  for (const reason of ["end_turn", "stop_sequence", "tool_use", "pause_turn", "refusal"] as const) {
    assert.equal(isTruncated(reason), false, reason);
  }
  assert.equal(isTruncated(null), false);
});

test("appendExchange returns a new history and keeps the full assistant content", () => {
  const history: Anthropic.MessageParam[] = [];
  const next = appendExchange(history, "Tên tôi là An.", content);

  assert.equal(history.length, 0, "mảng cũ không bị sửa");
  assert.deepEqual(
    next.map((m) => m.role),
    ["user", "assistant"],
  );
  assert.equal(next[1].content, content, "gửi lại nguyên content, không chỉ text");

  const after = appendExchange(next, "Tên tôi là gì?", content);
  assert.equal(after.length, 4);
  assert.equal(after[0].role, "user", "lượt đầu luôn là user");
});

test("charsPerToken counts code points, not UTF-16 units", () => {
  assert.equal(charsPerToken("abcd", 1), 4);
  assert.equal(charsPerToken("Việt", 2), 2);
  assert.equal(charsPerToken("😀😀", 1), 2); // emoji = 2 UTF-16 units nhưng 1 code point
  assert.throws(() => charsPerToken("abc", 0), RangeError);
});
