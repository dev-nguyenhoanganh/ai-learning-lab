# Sampling and Non-determinism

## Short definition

- **Sampling**: ở mỗi bước, model tạo một phân phối xác suất cho token tiếp theo rồi **chọn ngẫu nhiên theo phân phối đó**, thay vì luôn chọn một token cố định.
- **Non-determinism**: hệ quả của sampling. Cùng input **không đảm bảo** cùng output.

## Problem it solves

Giải thích vì sao cùng một prompt chạy hai lần cho hai cách diễn đạt khác nhau, dù cả hai đều đúng. Và rút ra hệ quả quan trọng nhất: cách **test** một tính năng dùng Claude phải khác cách test code tất định.

## How it works

### Sampling và temperature

- **Temperature** định hình phân phối: thấp → xác suất dồn vào token khả năng cao nhất, output lặp lại hơn; cao → phân phối phẳng hơn, output đa dạng hơn.
- `temperature: 0` làm output **lặp lại hơn**, nhưng **không đảm bảo giống hệt** giữa các call. Nó cũng không làm câu trả lời "đúng hơn".

### Sampling parameter phụ thuộc model

| Model / điều kiện | `temperature`, `top_p`, `top_k` |
|---|---|
| Fable 5.x, Opus 5.5 / 5 / 4.8 / 4.7, Sonnet 5 | Đã bỏ: gửi lên → 400 |
| Sonnet 5.5, Haiku 5.5 | Giá trị khác mặc định → 400 |
| Opus 4.6, Sonnet 4.6, Haiku 4.5 và cũ hơn | Còn nhận |
| API version `2026-10-21` | 400 trên mọi model |

Trên model mới nhất, hành vi được điều khiển bằng **prompting** (và `effort`), không bằng sampling parameter. Bảng này đổi nhanh: kiểm tra API reference lúc build.

### Hệ quả cho testing và eval

| Cần kiểm tra | Cách |
|---|---|
| Cấu trúc: field bắt buộc có mặt, giá trị trong khoảng, output parse được | **Assert theo property** bằng code |
| Ý nghĩa: đúng ý, đúng giọng, bám tài liệu | **Eval** với **model-graded judge**, chạy nhiều case, đo tỉ lệ |

Không assert **exact text**: model có thể diễn đạt cùng một đáp án đúng theo nhiều cách, nên test sẽ flaky.

## Important terminology

| Term | Giải thích |
|---|---|
| Temperature | Tham số làm phân phối nhọn hơn (thấp) hoặc phẳng hơn (cao) |
| `top_p` / `top_k` | Giới hạn tập token được sample (theo xác suất tích lũy / theo số lượng) |
| Property-based assertion | Kiểm tra thuộc tính phải đúng thay vì so nguyên văn |
| Model-graded judge (LLM-as-judge) | Dùng một model chấm output theo rubric |

## Example

```ts
// Flaky
expect(reply).toBe("Đơn hàng #123 đang được giao.");

// Ổn định
const data = JSON.parse(reply);
expect(data.orderId).toBe("123");
expect(["shipping", "delivered"]).toContain(data.status);
```

Minh họa, chưa chạy thật.

## When to use / when not to use

- **Assert theo property** cho mọi output có cấu trúc. Dùng structured outputs nếu cần schema chắc chắn.
- **Eval với judge** khi phải đánh giá ý nghĩa; không dùng judge cho thứ code kiểm được (rẻ hơn, tất định).
- **Không** dựa vào `temperature: 0` để có output ổn định, nhất là khi model không còn nhận tham số này.

## Trade-offs and limitations

- Assertion theo property bỏ sót lỗi về ý nghĩa; judge bắt được nhưng tốn tiền và bản thân cũng non-deterministic, cần hiệu chỉnh với nhãn người (D4.1).
- Một lần chạy không có ý nghĩa thống kê: cần nhiều lượt trên nhiều input.

## Common misconceptions

- "Temperature 0 = chính xác." Sai: chỉ nhất quán hơn, và không đảm bảo giống hệt.
- "Prompt chạy đúng một lần là xong." Sai: đo tỉ lệ trên bộ test.
- "Muốn ổn định thì đặt `temperature`." Trên model mới nhất, việc này trả 400.

## Related concepts

- [Tokens and Context Window](tokens-and-context-window.md)
- Evaluation design (D4.1): golden set, LLM-as-judge.
- Structured output và defensive parsing (D6.3).
- Wiki: [LLM Fundamentals](https://github.com/dev-nguyenhoanganh/ai-learning-lab/wiki/LLM-Fundamentals) (bài 2. How LLMs Behave, Module 1).
- Exam skill liên quan (giả thuyết): D5.1, D4.1. Xem `certification/claude-developer-foundations/exam-blueprint.md`.

## Sources

- Bài "How LLMs Behave", Module 1: MSO Foundations (khóa Developer, Anthropic); ghi chú trong issue #51.
- https://platform.claude.com/docs/en/about-claude/models/overview
- Bảng sampling parameter theo model và API version `2026-10-21`: lấy từ bản tóm tắt tài liệu trong skill `claude-api` (cache 2026-11-03), chưa đối chiếu nguyên văn.
- Phần cơ chế temperature và property-based assertion: kiến thức chung.
- Accessed: 2026-11-30
