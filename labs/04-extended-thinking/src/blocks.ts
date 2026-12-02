// Các hàm thuần (pure) để đọc content blocks. Không gọi API nên test offline được.
import type Anthropic from "@anthropic-ai/sdk";

type Block = Anthropic.ContentBlock;

/**
 * Lấy câu trả lời bằng cách lọc theo `type`, không dựa vào vị trí.
 * Khi bật thinking, `content[0]` thường là block `thinking`, nên `content[0].text` là undefined.
 */
export function extractText(content: Block[]): string {
  return content
    .filter((b): b is Anthropic.TextBlock => b.type === "text")
    .map((b) => b.text)
    .join("");
}

/** BẪY: chỉ giữ `thinking` nên âm thầm làm rơi `redacted_thinking`. Giữ ở đây để test chứng minh lỗi. */
export function naiveReasoningBlocks(content: Block[]): Block[] {
  return content.filter((b) => b.type === "thinking");
}

/** Cách đúng: block suy luận gồm cả hai type. */
export function reasoningBlocks(content: Block[]): Block[] {
  return content.filter((b) => b.type === "thinking" || b.type === "redacted_thinking");
}

/**
 * Lượt assistant gửi lại trong tool loop: dùng nguyên `content` của response.
 * Không lọc, không sắp xếp lại, không sửa. Đó là toàn bộ carry-back rule.
 */
export function assistantTurn(content: Block[]): Anthropic.MessageParam {
  return { role: "assistant", content };
}

/** Mô tả ngắn từng block để in ra khi quan sát. */
export function describeBlocks(content: Block[]) {
  return content.map((b) => {
    switch (b.type) {
      case "thinking":
        return { type: b.type, thinkingChars: b.thinking.length, signatureChars: b.signature.length };
      case "redacted_thinking":
        return { type: b.type, dataChars: b.data.length };
      case "text":
        return { type: b.type, textChars: b.text.length };
      case "tool_use":
        return { type: b.type, name: b.name, input: JSON.stringify(b.input) };
      default:
        return { type: b.type };
    }
  });
}

/** Số thinking token, hoặc null nếu API không trả `output_tokens_details`. */
export function thinkingTokens(usage: Anthropic.Usage): number | null {
  return usage.output_tokens_details?.thinking_tokens ?? null;
}
