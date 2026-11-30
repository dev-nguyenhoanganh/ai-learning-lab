# Tokens and Context Window

## Short definition

- **Token** là đơn vị model đọc và viết (thường là một subword). Mọi thứ model xử lý đều tính bằng token, và token là đơn vị tính giá.
- **Context window** là tổng số token model nhận cho **một request**: system prompt, toàn bộ hội thoại, tài liệu, tool definitions, tool results **và** output. Nó là một **ngân sách cố định**.

## Problem it solves

Hai câu hỏi thực tế khi build: "tính năng này tốn bao nhiêu?" và "input này có vừa không?". Cả hai đều trả lời bằng token, không bằng từ hay ký tự. Hiểu context window như một ngân sách giải thích vì sao session dài cuối cùng sẽ hỏng nếu ứng dụng không trim hoặc summarize lịch sử.

## How it works

### Token

- Claude không đọc ký tự hay từ, mà đọc token do **tokenizer** của model tách ra.
- Số ký tự/token **phụ thuộc tokenizer và khác nhau giữa các thế hệ model**. Ví dụ: tokenizer từ Opus 4.7 trở đi dùng khoảng 1×–1,35× số token so với Opus 4.6 / Sonnet 4.6 cho cùng văn bản. Mọi rule of thumb chỉ là ước lượng.
- Đếm chính xác bằng `POST /v1/messages/count_tokens`; đo lại khi đổi model.

### Context window: hai hành vi ở biên

| Chạm trần khi | Kết quả | Xử lý |
|---|---|---|
| **Input** đã lớn hơn window | 400 `invalid_request_error` (`prompt is too long`), **trước khi** sinh | Trim/summarize rồi gửi lại; retry nguyên request vô ích |
| Input vừa, **output** chạm trần lúc sinh | HTTP 200, trả phần đã sinh, `stop_reason: "model_context_window_exceeded"` (model 4.5+). **Không** raise error | Kiểm tra `stop_reason` trước khi dùng output |

- Model **không có trí nhớ** giữa các request: ứng dụng gửi lại lịch sử ở mỗi lượt, nên mỗi lượt tốn nhiều input token hơn lượt trước.
- Dev ít gặp giới hạn vì input test ngắn; production có input dài hơn và nhiều lượt hơn nên window đầy nhanh hơn.
- Kích thước window theo model (phần lớn model hiện tại 1M, Haiku 4.5 200K): tra Models API (`max_input_tokens`), đừng hard-code.

## Important terminology

| Term | Giải thích |
|---|---|
| Tokenizer | Thành phần tách văn bản thành token; khác nhau theo thế hệ model |
| Context window | Ngân sách token cho một request, gồm cả input và output |
| `model_context_window_exceeded` | Stop reason khi chạm trần window trong lúc sinh |
| Trim / summarize / compaction | Cắt bớt, tóm tắt hoặc nén lịch sử để giữ session trong ngân sách |

## Example

```ts
const res = await client.messages.create({ model, max_tokens, messages });

switch (res.stop_reason) {
  case "end_turn":
    return extractText(res);
  case "max_tokens":
  case "model_context_window_exceeded":
    // Output bị cụt: không coi là thành công. Trim/summarize lịch sử, hoặc báo lỗi rõ ràng.
    throw new TruncatedOutputError(res.stop_reason);
}
```

Minh họa, chưa chạy thật. `extractText` và `TruncatedOutputError` là hàm/lớp tự định nghĩa.

## When to use / when not to use

- **Nghĩ theo token** mỗi khi ước lượng chi phí, đặt `max_tokens`, hay thiết kế lượng tài liệu nhồi vào prompt.
- **Không** dùng rule of thumb ký tự/token cho quyết định chính xác (billing, cắt input sát giới hạn): đo bằng `count_tokens`.

## Trade-offs and limitations

- Window lớn cho phép đưa nhiều tài liệu hơn, nhưng chi phí tăng tuyến tính và thông tin nhiễu có thể giảm chất lượng.
- Trim làm mất ngữ cảnh cũ; summarize tốn thêm một call và có thể bỏ sót chi tiết.

## Common misconceptions

- "1 token = 1 từ" hoặc "4 ký tự/token cho mọi model". Sai: phụ thuộc tokenizer và ngôn ngữ.
- "Chỉ prompt mới tốn token." Sai: tool definitions, tool results, lịch sử và output đều tính.
- "Chạm trần context window thì API luôn báo lỗi." Sai: chạm trần lúc sinh trả 200 với output cụt.

## Related concepts

- [Sampling and Non-determinism](sampling-and-non-determinism.md)
- [Extended Thinking](extended-thinking.md): thinking token cũng ăn vào `max_tokens`.
- Context engineering (D6.1): compaction, cắt tool output.
- Wiki: [LLM Fundamentals](https://github.com/dev-nguyenhoanganh/ai-learning-lab/wiki/LLM-Fundamentals) (bài 2. How LLMs Behave, Module 1).
- Exam skill liên quan (giả thuyết): D5.1, D6.1, D2.1. Xem `certification/claude-developer-foundations/exam-blueprint.md`.

## Sources

- Bài "How LLMs Behave", Module 1: MSO Foundations (khóa Developer, Anthropic); ghi chú trong issue #51.
- https://platform.claude.com/docs/en/build-with-claude/context-windows
- https://platform.claude.com/docs/en/build-with-claude/token-counting
- https://platform.claude.com/docs/en/about-claude/models/overview
- Chi tiết lỗi `prompt is too long`, stop reason `model_context_window_exceeded` và tỉ lệ tokenizer: lấy từ bản tóm tắt tài liệu trong skill `claude-api` (cache 2026-11-03), chưa đối chiếu nguyên văn.
- Accessed: 2026-11-30
