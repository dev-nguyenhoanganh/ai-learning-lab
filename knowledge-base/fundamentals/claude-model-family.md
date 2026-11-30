# Claude Model Family

## Short definition

Claude là một **họ model** chia thành các capability tier: **Fable, Opus, Sonnet, Haiku**. Mỗi tier là một trade-off giữa **cost, latency và capability**. **Chọn model** và **bật reasoning mode** (adaptive thinking + effort) là hai quyết định **độc lập**.

## Problem it solves

Tránh hai lỗi đối xứng: dùng model đắt nhất cho mọi việc "cho chắc", và nhầm "tăng effort" với "nâng cấp model". Cho một quy trình chọn model dựa trên bằng chứng (eval) thay vì cảm giác.

## How it works

### Bốn tier

| Tier | Vai trò | Model hiện tại (2026-11) | Giá input/output (USD / 1M token) |
|---|---|---|---|
| Fable | Mạnh nhất: reasoning, coding, agentic work đòi hỏi cao nhất | `claude-fable-5-2` | $8 / $40 |
| Opus | Việc khó vượt tầm Sonnet | `claude-opus-5-5` | $4 / $20 |
| Sonnet | Mặc định cân bằng cho production | `claude-sonnet-5-5` | $2 / $10 |
| Haiku | Nhanh, rẻ, cho task trong năng lực của nó | `claude-haiku-5-5` | $0.10 / $0.50 |

Ngoài ra có Claude Mythos (năng lực như Fable, chỉ cho tổ chức được xác minh); khóa học không nhắc. Danh sách và giá đổi nhanh: tra Models overview hoặc Models API lúc build.

### Quy tắc chọn tier

1. Bắt đầu với **Sonnet**.
2. **Lên tier** chỉ khi eval cho thấy tier hiện tại không đạt quality bar.
3. **Xuống Haiku** chỉ khi eval cho thấy mức giảm chất lượng chấp nhận được.

### Reasoning mode là setting riêng, theo từng request

- Model hiện tại dùng **adaptive thinking**: model tự quyết khi nào và bao nhiêu để nghĩ.
- Chỉnh độ sâu bằng `output_config.effort` (`low | medium | high | xhigh | max`), không bằng token budget. `budget_tokens` deprecated, 400 trên model mới nhất.
- Thinking content bị omit mặc định trên model mới nhất; `display: "summarized"` để hiển thị.
- Đáng tiền với bài toán khó nhiều bước; lãng phí với lookup và classification.

Mặc định khác nhau theo model:

| Model | Thinking mặc định | Tắt được? | Effort mặc định |
|---|---|---|---|
| Fable 5.x | Luôn bật | Không (400) | `high` |
| Opus 5.5 | Adaptive | Không (400 ở mọi effort) | `medium` |
| Sonnet 5.5 | Adaptive | Không qua `disabled`; `{type: "between_tools"}` ở effort ≤ `high` | `high` |
| Haiku 5.5 | Adaptive | Có, ở effort ≤ `high` | `medium` |
| Opus 4.8 / 4.7 | Tắt tới khi đặt `adaptive` | Có | `high` |

Trên model không tắt được thinking, "giảm reasoning" = **hạ effort**.

### Hai đòn bẩy kết hợp

|  | Effort thấp | Effort cao |
|---|---|---|
| Model nhỏ | Rẻ, nhanh nhất | Tốn thêm token để nghĩ |
| Model lớn | Nhanh, trực tiếp, giá/token cao | Task khó nhất |

Trước khi dựng cascade nhiều model, đo phương án **model mạnh nhất ở effort thấp hơn**: trên model mới, effort thấp thường bằng hoặc hơn model thế hệ trước ở effort cao.

## Important terminology

| Term | Giải thích |
|---|---|
| Capability tier | Nhóm model theo mức năng lực/giá (Fable, Opus, Sonnet, Haiku) |
| Capability envelope | Phạm vi task mà một model làm tốt |
| Adaptive thinking | Model tự quyết lượng suy luận |
| Effort | Mức nỗ lực (`output_config.effort`), gợi ý mềm, ảnh hưởng mọi output token |

## Example

```ts
// Cùng model, hai cấu hình reasoning khác nhau theo route
await client.messages.create({
  model: "claude-sonnet-5-5",
  max_tokens: 256,
  output_config: { effort: "low" },   // phân loại ticket
  messages,
});

await client.messages.create({
  model: "claude-opus-5-5",
  max_tokens: 16000,
  output_config: { effort: "high" },  // lập kế hoạch migration nhiều bước
  messages,
});
```

Minh họa, chưa chạy thật.

## When to use / when not to use

- **Tier cao** khi eval cho thấy tier thấp hơn không đạt; **không** chỉ vì "task có vẻ khó".
- **Effort cao** cho reasoning/planning nhiều bước, agentic coding; **không** cho classification, extraction, lookup.

## Trade-offs and limitations

- Tier cao: chất lượng tốt hơn ở task khó, đổi lại giá và latency.
- Effort cao: tốn output token, tăng latency; không cải thiện task dễ.
- Đổi model (kể cả bản mới cùng tier) có thể đổi hành vi → cần regression eval (D5.2).

## Common misconceptions

- "Effort cao = model mạnh hơn." Sai: hai đòn bẩy độc lập.
- "Tắt thinking bằng `{type: \"disabled\"}` trên mọi model." Sai: Fable, Opus 5.5, Sonnet 5.5 trả 400.
- "Cứ dùng tier cao nhất cho chắc." Sai: đổi tier phải dựa vào eval.

## Related concepts

- [Extended Thinking](extended-thinking.md): cơ chế bật thinking, effort, carry-back.
- [Tokens and Context Window](tokens-and-context-window.md): tokenizer khác nhau giữa thế hệ model.
- Prompting modes: thêm ví dụ có thể cho phép dùng model rẻ hơn.
- Wiki: [1.3 Models & Reasoning](https://github.com/dev-nguyenhoanganh/ai-learning-lab/wiki/1.3-Models-and-Reasoning).
- Exam skill liên quan (giả thuyết): D5.1, D5.2. Xem `certification/claude-developer-foundations/exam-blueprint.md`.

## Open questions

- "MSO" trong tên Module 1 là viết tắt của gì? (Câu hỏi mở từ note Extended Thinking.)

## Sources

- Bài "Models & Reasoning", Module 1: MSO Foundations (khóa Developer, Anthropic); ghi chú trong issue #52.
- https://platform.claude.com/docs/en/about-claude/models/overview
- https://platform.claude.com/docs/en/build-with-claude/adaptive-thinking
- https://platform.claude.com/docs/en/build-with-claude/effort
- https://platform.claude.com/docs/en/about-claude/models/optimizing-for-cost-and-intelligence
- Bảng model, giá, mặc định thinking/effort: lấy từ bản tóm tắt tài liệu trong skill `claude-api` (cache 2026-11-03), chưa đối chiếu nguyên văn.
- Accessed: 2026-11-30
