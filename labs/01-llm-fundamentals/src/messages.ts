// Hàm thuần xử lý request/response. Không gọi API, nên test offline được.
import type Anthropic from "@anthropic-ai/sdk";

/**
 * Ghép mọi block `text` trong response.
 * `content` là mảng block (text, thinking, tool_use, ...), nên không được giả định `content[0].text`.
 */
export function extractText(content: Anthropic.ContentBlock[]): string {
  return content
    .filter((b): b is Anthropic.TextBlock => b.type === "text")
    .map((b) => b.text)
    .join("");
}

/**
 * Output có bị cắt cụt không?
 * Cả hai trường hợp đều trả HTTP 200, nên chỉ `stop_reason` mới cho biết.
 * - `max_tokens`: chạm giới hạn `max_tokens` của request.
 * - `model_context_window_exceeded`: chạm trần context window trong lúc sinh.
 */
export function isTruncated(stopReason: Anthropic.StopReason | null): boolean {
  return stopReason === "max_tokens" || stopReason === "model_context_window_exceeded";
}

/**
 * Trả về lịch sử MỚI gồm lượt user và lượt assistant vừa nhận (không sửa mảng cũ).
 * Model không nhớ gì giữa các request: muốn lượt sau "biết" lượt trước,
 * ứng dụng phải gửi lại toàn bộ mảng này.
 * Gửi lại nguyên `content` của assistant (không chỉ text) để không làm rơi block nào.
 */
export function appendExchange(
  history: Anthropic.MessageParam[],
  userText: string,
  assistantContent: Anthropic.ContentBlock[],
): Anthropic.MessageParam[] {
  return [
    ...history,
    { role: "user", content: userText },
    { role: "assistant", content: assistantContent },
  ];
}

/** Số ký tự (Unicode code point) trên mỗi token, làm tròn 2 chữ số. */
export function charsPerToken(text: string, tokens: number): number {
  if (tokens <= 0) throw new RangeError("tokens phải > 0");
  return Math.round(([...text].length / tokens) * 100) / 100;
}
