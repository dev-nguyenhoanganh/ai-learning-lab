// Test offline: không cần API key. Chạy bằng `npm test`.
import { test } from "node:test";
import assert from "node:assert/strict";
import type Anthropic from "@anthropic-ai/sdk";
import { checkPairing, describeMessages, nextAction, runToolCalls, toolUseBlocks } from "./loop.ts";
import { HISTORY_CASES } from "./histories.ts";
import { ORDER_TOOL_HANDLERS, ORDER_TOOLS } from "./tools.ts";

// Fixture có hình dạng giống content của một response thật (parallel tool use).
const content = [
  { type: "text", text: "Để mình kiểm tra.", citations: null },
  { type: "tool_use", id: "toolu_a", name: "get_order_status", input: { order_id: "A1001" } },
  { type: "tool_use", id: "toolu_b", name: "get_order_status", input: { order_id: "A9999" } },
] as unknown as Anthropic.ContentBlock[];

test("nextAction: only tool_use runs tools; truncated or refused turns abort", () => {
  assert.equal(nextAction("tool_use"), "run_tools");
  assert.equal(nextAction("end_turn"), "done");
  assert.equal(nextAction("stop_sequence"), "done");
  for (const reason of ["max_tokens", "refusal", "pause_turn", "model_context_window_exceeded"] as const) {
    assert.equal(nextAction(reason), "abort", reason);
  }
  assert.equal(nextAction(null), "abort");
});

test("toolUseBlocks returns every tool_use block in order", () => {
  assert.deepEqual(
    toolUseBlocks(content).map((b) => b.id),
    ["toolu_a", "toolu_b"],
  );
});

test("runToolCalls keeps order, pairs ids, and turns failures into is_error results", async () => {
  const calls = [
    ...toolUseBlocks(content),
    { type: "tool_use", id: "toolu_c", name: "toString", input: {} },
    { type: "tool_use", id: "toolu_d", name: "get_order_status", input: {} },
  ] as Anthropic.ToolUseBlock[];

  const results = await runToolCalls(calls, ORDER_TOOL_HANDLERS);

  assert.deepEqual(
    results.map((r) => r.tool_use_id),
    ["toolu_a", "toolu_b", "toolu_c", "toolu_d"],
  );
  assert.equal(results[0].is_error, undefined);
  assert.match(String(results[0].content), /"status":"shipped"/);
  assert.equal(results[1].is_error, true);
  assert.match(String(results[1].content), /A9999 not found/);
  // Tên trùng thuộc tính của Object.prototype vẫn phải bị coi là tool lạ.
  assert.equal(results[2].is_error, true);
  assert.match(String(results[2].content), /Unknown tool: toString/);
  assert.equal(results[3].is_error, true);
  assert.match(String(results[3].content), /Missing required parameter "order_id"/);
});

test("every E1 tool schema has an implementation", () => {
  for (const tool of ORDER_TOOLS) assert.ok(Object.hasOwn(ORDER_TOOL_HANDLERS, tool.name), tool.name);
});

test("checkPairing accepts both control histories", () => {
  for (const name of ["ok-single", "ok-parallel"]) {
    const c = HISTORY_CASES.find((h) => h.name === name)!;
    assert.deepEqual(checkPairing(c.messages), [], name);
  }
});

test("checkPairing flags every broken history the docs say is invalid", () => {
  const expected: Record<string, RegExp> = {
    "missing-result": /thiếu tool_result/,
    "wrong-id": /không khớp/,
    "text-before-result": /đứng trước tool_result/,
    "parallel-one-missing": /thiếu tool_result cho toolu_01_second/,
  };
  for (const [name, pattern] of Object.entries(expected)) {
    const c = HISTORY_CASES.find((h) => h.name === name)!;
    assert.equal(c.docsExpectation, "400", name);
    const problems = checkPairing(c.messages);
    assert.ok(problems.some((p) => pattern.test(p)), `${name}: ${problems.join(" | ")}`);
  }
});

test("checkPairing is stricter than the API on split result messages (by design)", () => {
  const c = HISTORY_CASES.find((h) => h.name === "parallel-split-messages")!;
  assert.match(checkPairing(c.messages).join(" | "), /thiếu tool_result cho toolu_01_second/);
});

test("checkPairing allows a trailing assistant tool_use (loop still waiting for results)", () => {
  const pending: Anthropic.MessageParam[] = [
    { role: "user", content: "Đơn A1001?" },
    { role: "assistant", content: [{ type: "tool_use", id: "toolu_x", name: "get_order_status", input: {} }] },
  ];
  assert.deepEqual(checkPairing(pending), []);
});

test("describeMessages summarizes roles, block types and ids", () => {
  const c = HISTORY_CASES.find((h) => h.name === "ok-parallel")!;
  assert.deepEqual(describeMessages(c.messages), [
    "[0] user: text",
    "[1] assistant: tool_use(get_order_status, toolu_01_first), tool_use(get_order_status, toolu_01_second)",
    "[2] user: tool_result(toolu_01_first), tool_result(toolu_01_second), text",
  ]);
});
