# Extended Thinking

## Short definition

Extended thinking cho phép model suy luận từng bước trước khi trả lời. Phần suy luận được trả về trong các block riêng: `thinking` hoặc `redacted_thinking`. Các block này nằm trước block `text` chứa câu trả lời.

Prompting quyết định Claude tạo ra **cái gì**. Extended thinking quyết định Claude làm **bao nhiêu việc** trước khi trả lời.

## Problem it solves

Có những task model phải giữ nhiều ràng buộc cùng lúc, ví dụ biến đổi toán học, logic multi-hop, hay lập kế hoạch cho chuỗi hành động phụ thuộc nhau. Nếu trả lời ngay, model dễ bỏ sót các phụ thuộc đó. Lượt suy luận là nơi model xử lý chúng.

## How it works

### Request

```json
{
  "model": "claude-opus-5-5",
  "max_tokens": 16000,
  "thinking": { "type": "adaptive", "display": "summarized" },
  "output_config": { "effort": "medium" },
  "messages": [ ... ]
}
```

- `thinking.type`:
  - `"adaptive"`: cách khuyến nghị. Model tự quyết định cần suy luận bao nhiêu.
  - `"enabled"` + `budget_tokens`: cách cũ, đã deprecated.
  - `"disabled"`: tắt thinking.
- Claude 5 trở lên: thinking bật sẵn, không cần cấu hình.
- Opus 4.8/4.7/4.6 và Sonnet 4.6: thinking tắt cho tới khi đặt `type: "adaptive"`.
- `budget_tokens`:
  - Deprecated.
  - Model 4.7 trở đi trả **400** nếu dùng.
  - Ngược lại, model 4.5 trở về trước trả 400 nếu dùng `adaptive`.
- `output_config.effort`:
  - Nằm ở top-level của request, **không** nằm trong `thinking`.
  - Giá trị: `low | medium | high | xhigh | max`. Không phải model nào cũng hỗ trợ `xhigh`/`max`.
  - Mặc định là `high` trên hầu hết model, `medium` trên Opus 5.5 và Haiku 5.5.
  - Effort là "soft guidance" (gợi ý mềm). `max_tokens` mới là giới hạn cứng.
  - Effort ảnh hưởng đến mọi output token: text, tool call và thinking.
- `thinking.display`:
  - `"summarized"`: có bản tóm tắt. Mặc định trên Opus/Sonnet 4.6 trở về trước.
  - `"omitted"`: field `thinking` rỗng. Mặc định trên Claude 5.x và Opus 4.7/4.8.
  - `"updates"`: bản beta, cần header riêng.

### Response

```json
{
  "content": [
    { "type": "thinking", "thinking": "Let me break this down...", "signature": "WaUj..." },
    { "type": "text", "text": "Based on my analysis..." }
  ],
  "usage": {
    "input_tokens": 25,
    "output_tokens": 348,
    "output_tokens_details": { "thinking_tokens": 312 }
  }
}
```

- Khi `display: "omitted"`: block vẫn có trong response, `"thinking": ""`, và phần suy luận đã mã hóa nằm trong `signature`.
- Redacted thinking là một type khác: `{ "type": "redacted_thinking", "data": "..." }`. Hệ thống an toàn tạo ra loại block này. Nó không liên quan đến `display`.
- Khi không suy nghĩ ở một request, model không trả về thinking block nào. "No level guarantees a thinking block on every request."
- Streaming:
  - `content_block_start` (type `thinking`)
  - `thinking_delta`
  - `signature_delta` (gửi một lần, ngay trước `content_block_stop`)
  - Sau đó là các text block, đến qua `text_delta`.

### Carry-back rule (tool use)

> "when you return tool results, you must pass the thinking blocks from the assistant message back to the API, complete and unmodified."

- Sửa, sắp xếp lại hoặc bỏ một phần các block này → **400**. Áp dụng cả cho `redacted_thinking`.
- Một tool-use loop được tính là **một assistant turn**. Không bật/tắt thinking giữa turn.
- Ba mức yêu cầu:
  - **Bắt buộc:** gửi lại trong cùng một tool-use turn.
  - **Khuyến nghị:** gửi lại toàn bộ qua các turn.
  - **Được phép:** khi không dùng tool, có thể bỏ thinking của các turn trước.
- Bẫy khi viết code: lọc bằng `block.type == "thinking"` sẽ âm thầm làm rơi `redacted_thinking`.
- Nếu lo context phình to, hãy dùng context engineering. Không được xóa thinking block.

### Chi phí

- Thinking token tính giá như output token và được tính vào `max_tokens`.
- Bạn trả tiền cho **toàn bộ** quá trình suy luận, không chỉ phần summary hiển thị: "You are billed for the full thinking process, not the thinking content visible in the response." Việc tạo summary không mất phí.

## Important terminology

| Term | Nghĩa |
|---|---|
| Thinking block | Block `type: "thinking"` chứa suy luận (hoặc chuỗi rỗng) và `signature` |
| Signature | Chuỗi được mã hóa để xác minh block không bị sửa. Phải gửi lại nguyên vẹn |
| Redacted thinking | Block `redacted_thinking` có field `data` đã mã hóa. Không đọc được nhưng vẫn phải gửi lại |
| Adaptive thinking | Model tự quyết định độ sâu suy luận cho từng request |
| Effort | Mức nỗ lực (gợi ý mềm), đặt tại `output_config.effort` |
| Display | Cách hiển thị thinking: `summarized` / `omitted` / `updates` |

## Example

| Task | Thinking? |
|---|---|
| Xếp lịch cho 6 người với nhiều ràng buộc | Bật, chọn effort theo độ khó |
| Phân loại ticket bug/feature/question | Tắt. Dùng prompt kèm output constraint |
| Chuyển CSV → JSON, trích xuất email | Tắt |
| Agent debug: đọc log → sửa → chạy test | Bật, ưu tiên suy luận cho bước lập kế hoạch. Bắt buộc tuân thủ carry-back |

## When to use / when not to use

- **Dùng:** task suy luận hoặc lập kế hoạch khó, khi trả lời sai thì đắt. Agentic loop nhiều tool call.
- **Không dùng:** classification, extraction, format conversion, câu trả lời ngắn mang tính dữ kiện. Với các task này, một prompt có ràng buộc tốt thì rẻ hơn và chính xác không kém.

## Trade-offs and limitations

- Tốn thêm output token và tăng latency.
- Phải tự hiệu chỉnh effort.
- Phải tuân thủ carry-back trong tool loop.
- Trên Opus 5.5 / Sonnet 5.5 / Fable 5.x, forced tool use (`tool_choice` = `any`/`tool`) bị từ chối với lỗi 400. Ở chế độ `enabled`, `tool_choice` chỉ được là `auto` hoặc `none`.

## Common misconceptions

- "Thinking rỗng nghĩa là model không suy nghĩ." Sai: đó là `display: "omitted"`, và bạn vẫn trả tiền cho phần suy luận.
- "Dùng `budget_tokens` để chỉnh độ sâu." Sai: cách này deprecated và trả 400 trên model 4.7 trở đi. Dùng `effort`.
- "`effort` nằm trong `thinking`." Sai: nó nằm ở `output_config.effort`.
- "Tóm tắt hoặc xóa thinking block để tiết kiệm context." Sai: request sẽ bị 400. Dùng context engineering.
- "`display: summarized` thì rẻ hơn." Sai: chi phí giống nhau với mọi giá trị `display`.
- "Effort cao = chọn model mạnh hơn." Sai: chọn model là một quyết định riêng, được học trong module MSO Foundations.
- Lấy câu trả lời bằng `content[0].text`. Sai: khi bật thinking, `content[0]` là thinking block. Hãy lọc theo `type === "text"`.

## Claude Code

> UNVERIFIED: phần này lấy từ bản tóm tắt của https://code.claude.com/docs/en/model-config, không phải trích nguyên văn. Cần tự đọc trang để kiểm tra.

- **Chỉnh effort:**
  - `/effort` hoặc cờ `--effort`
  - Biến môi trường `CLAUDE_CODE_EFFORT_LEVEL`
  - Setting `effortLevel` hoặc `modelSettings`
- **Bật/tắt thinking:**
  - Phím `Alt+T` trên Windows
  - Mặc định toàn cục: setting `alwaysThinkingEnabled`
- **Xem suy luận:** `Ctrl+O` để xem, `showThinkingSummaries: true` để có summary.
- `ultrathink` trong prompt yêu cầu suy luận sâu hơn cho một lượt.
- Effort mặc định trong Claude Code có thể khác với mặc định của API. Đây là điểm mâu thuẫn chưa được giải quyết.

## Related concepts

- Model selection: module MSO Foundations
- Context engineering
- Tool use / agentic loop
- Prompting với output constraint
- Lab thực hành: [labs/04-extended-thinking](../../labs/04-extended-thinking/README.md)

## Open questions

- "MSO" là viết tắt của gì?
- Effort mặc định chính xác của từng model trong Claude Code.

## Sources

- Bài học "Extended Thinking" trên Anthropic Partner Academy (khóa CCDV-F). Người học cung cấp nội dung.
- https://platform.claude.com/docs/en/build-with-claude/thinking
- https://platform.claude.com/docs/en/build-with-claude/extended-thinking
- https://platform.claude.com/docs/en/build-with-claude/effort
- https://platform.claude.com/docs/en/build-with-claude/thinking-steering-and-cost
- https://code.claude.com/docs/en/model-config (chỉ có bản tóm tắt, UNVERIFIED)
- Accessed: 2026-11-30
