// History tự dựng cho E2: hai history hợp lệ (đối chứng) và các biến thể sai cấu trúc có chủ đích.
// Dùng chung cho e2-broken-loop.ts (gửi lên API) và loop.test.ts (chạy checkPairing offline).
import type Anthropic from "@anthropic-ai/sdk";

type Expectation = "200" | "400" | "open question";

export interface HistoryCase {
  name: string;
  /** Điều tài liệu nói (hoặc chưa nói) về case này. */
  docsExpectation: Expectation;
  note: string;
  messages: Anthropic.MessageParam[];
}

const ID_1 = "toolu_01_first";
const ID_2 = "toolu_01_second";

const question: Anthropic.MessageParam = { role: "user", content: "Đơn A1001 và A1002 đang ở đâu?" };

function toolUse(id: string, orderId: string): Anthropic.ToolUseBlockParam {
  return { type: "tool_use", id, name: "get_order_status", input: { order_id: orderId } };
}

function toolResult(id: string, status: string): Anthropic.ToolResultBlockParam {
  return { type: "tool_result", tool_use_id: id, content: JSON.stringify({ status }) };
}

const singleCall: Anthropic.MessageParam = { role: "assistant", content: [toolUse(ID_1, "A1001")] };
const parallelCalls: Anthropic.MessageParam = {
  role: "assistant",
  content: [toolUse(ID_1, "A1001"), toolUse(ID_2, "A1002")],
};

export const HISTORY_CASES: HistoryCase[] = [
  {
    name: "ok-single",
    docsExpectation: "200",
    note: "Đối chứng: một tool_use, một tool_result cùng id.",
    messages: [question, singleCall, { role: "user", content: [toolResult(ID_1, "shipped")] }],
  },
  {
    name: "ok-parallel",
    docsExpectation: "200",
    note: "Đối chứng: hai tool_use, cả hai tool_result trong MỘT message, text đặt sau.",
    messages: [
      question,
      parallelCalls,
      {
        role: "user",
        content: [toolResult(ID_1, "shipped"), toolResult(ID_2, "processing"), { type: "text", text: "Trả lời ngắn thôi." }],
      },
    ],
  },
  {
    name: "missing-result",
    docsExpectation: "400",
    note: "User turn sau tool_use chỉ có text, không có tool_result.",
    messages: [question, singleCall, { role: "user", content: "Sao rồi?" }],
  },
  {
    name: "wrong-id",
    docsExpectation: "400",
    note: "tool_result có tool_use_id không khớp với id của tool_use.",
    messages: [question, singleCall, { role: "user", content: [toolResult("toolu_01_wrong_id", "shipped")] }],
  },
  {
    name: "text-before-result",
    docsExpectation: "400",
    note: "Text đứng trước tool_result trong cùng content array.",
    messages: [
      question,
      singleCall,
      { role: "user", content: [{ type: "text", text: "Kết quả đây:" }, toolResult(ID_1, "shipped")] },
    ],
  },
  {
    name: "parallel-one-missing",
    docsExpectation: "400",
    note: "Hai tool_use nhưng chỉ trả một tool_result.",
    messages: [question, parallelCalls, { role: "user", content: [toolResult(ID_1, "shipped")] }],
  },
  {
    name: "parallel-split-messages",
    docsExpectation: "open question",
    note: "Hai tool_result tách thành hai user message liên tiếp. API gộp các message cùng role liên tiếp, nên có thể vẫn hợp lệ.",
    messages: [
      question,
      parallelCalls,
      { role: "user", content: [toolResult(ID_1, "shipped")] },
      { role: "user", content: [toolResult(ID_2, "processing")] },
    ],
  },
];
