// Hàm thuần cho tool-use loop. Không gọi API, nên test offline được.
import type Anthropic from "@anthropic-ai/sdk";

/** Implementation của một tool: nhận input do model sinh, trả chuỗi kết quả, hoặc ném lỗi. */
export type ToolImpl = (input: unknown) => string | Promise<string>;

/** Bước tiếp theo của loop, chỉ dựa vào stop_reason. */
export type LoopAction = "run_tools" | "done" | "abort";

/**
 * Quyết định bước tiếp theo từ `stop_reason`.
 * - `tool_use`: Claude đã kết thúc turn và đang chờ code của bạn chạy tool.
 * - `end_turn` / `stop_sequence`: xong.
 * - Còn lại (`max_tokens`, `refusal`, `pause_turn`, ...): dừng. Đặc biệt với `max_tokens`,
 *   block `tool_use` cuối có thể bị cắt cụt, nên không được chạy tool với input dở dang.
 */
export function nextAction(stopReason: Anthropic.StopReason | null): LoopAction {
  switch (stopReason) {
    case "tool_use":
      return "run_tools";
    case "end_turn":
    case "stop_sequence":
      return "done";
    default:
      return "abort";
  }
}

/** Lấy mọi block `tool_use` trong response. Một turn có thể có nhiều block (parallel tool use). */
export function toolUseBlocks(content: Anthropic.ContentBlock[]): Anthropic.ToolUseBlock[] {
  return content.filter((b): b is Anthropic.ToolUseBlock => b.type === "tool_use");
}

/**
 * Chạy đồng thời mọi tool call và trả về MỘT mảng `tool_result`, đúng thứ tự call.
 * Mảng này phải được gửi trong một user message duy nhất.
 * Tool lỗi hoặc tên tool lạ không làm hỏng loop: kết quả vẫn có mặt, kèm `is_error: true`.
 */
export async function runToolCalls(
  calls: Anthropic.ToolUseBlock[],
  handlers: Record<string, ToolImpl>,
): Promise<Anthropic.ToolResultBlockParam[]> {
  return Promise.all(
    calls.map(async (call): Promise<Anthropic.ToolResultBlockParam> => {
      try {
        // `call.name` do model sinh. Object.hasOwn chặn các tên như "toString" lấy nhầm từ prototype.
        if (!Object.hasOwn(handlers, call.name)) throw new Error(`Unknown tool: ${call.name}`);
        const content = await handlers[call.name](call.input);
        return { type: "tool_result", tool_use_id: call.id, content };
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        return { type: "tool_result", tool_use_id: call.id, content: message, is_error: true };
      }
    }),
  );
}

function blocksOf(message: Anthropic.MessageParam): Anthropic.ContentBlockParam[] {
  return typeof message.content === "string" ? [{ type: "text", text: message.content }] : message.content;
}

function isToolUse(b: Anthropic.ContentBlockParam): b is Anthropic.ToolUseBlockParam {
  return b.type === "tool_use";
}

function isToolResult(b: Anthropic.ContentBlockParam): b is Anthropic.ToolResultBlockParam {
  return b.type === "tool_result";
}

/**
 * Validator chạy local cho quy tắc ghép cặp `tool_use` ↔ `tool_result` (theo note và docs).
 * Trả về danh sách vấn đề; mảng rỗng nghĩa là validator không thấy lỗi.
 *
 * Quy tắc kiểm tra:
 * 1. Mỗi `tool_use` phải có `tool_result` cùng id trong user message NGAY SAU.
 * 2. Không có `tool_result` mang id không khớp với `tool_use` nào của turn trước.
 * 3. Trong user message đó, mọi `tool_result` đứng trước các block khác.
 *
 * Validator này cố ý chặt hơn mức cần thiết ở một chỗ: nó không gộp các user message liên tiếp.
 * API có thể gộp chúng (xem E2, case `parallel-split-messages`).
 */
export function checkPairing(messages: Anthropic.MessageParam[]): string[] {
  const problems: string[] = [];

  messages.forEach((message, i) => {
    if (message.role !== "assistant") return;
    const ids = blocksOf(message).filter(isToolUse).map((b) => b.id);
    if (ids.length === 0) return;

    const next = messages[i + 1];
    // Assistant turn cuối cùng có tool_use: loop đang chờ chạy tool, chưa phải lỗi.
    if (!next) return;
    if (next.role !== "user") {
      problems.push(`messages[${i + 1}] phải là user message chứa tool_result`);
      return;
    }

    const blocks = blocksOf(next);
    const resultIds = blocks.filter(isToolResult).map((b) => b.tool_use_id);
    for (const id of ids) {
      if (!resultIds.includes(id)) problems.push(`messages[${i + 1}] thiếu tool_result cho ${id}`);
    }
    for (const id of resultIds) {
      if (!ids.includes(id)) problems.push(`messages[${i + 1}] có tool_result với tool_use_id không khớp: ${id}`);
    }

    const firstOther = blocks.findIndex((b) => !isToolResult(b));
    const lastResult = blocks.findLastIndex(isToolResult);
    if (firstOther !== -1 && firstOther < lastResult) {
      problems.push(`messages[${i + 1}] có block khác đứng trước tool_result`);
    }
  });

  return problems;
}

/** Mô tả ngắn từng message (role + loại block) để in ra khi quan sát loop. */
export function describeMessages(messages: Anthropic.MessageParam[]): string[] {
  return messages.map((message, i) => {
    const parts = blocksOf(message).map((b) => {
      if (isToolUse(b)) return `tool_use(${b.name}, ${b.id})`;
      if (isToolResult(b)) return `tool_result(${b.tool_use_id}${b.is_error ? ", is_error" : ""})`;
      return b.type;
    });
    return `[${i}] ${message.role}: ${parts.join(", ")}`;
  });
}
