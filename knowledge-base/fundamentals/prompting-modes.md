# Prompting Modes (Zero-shot, One-shot, Multi-shot)

## Short definition

**Prompting mode** là số **ví dụ mẫu (worked examples)** đặt trong prompt:

- **Zero-shot**: chỉ instruction.
- **One-shot**: instruction + 1 cặp input → output.
- **Multi-shot (few-shot)**: instruction + nhiều cặp.

Ví dụ **không phải training data**: chúng chỉ nằm trong prompt của request đó.

## Problem it solves

Mô tả bằng lời thường không chốt được chính xác **hình dạng** output (cấu trúc, casing, edge case). Một ví dụ đúng cho model thấy trực tiếp thứ bạn muốn, thường nhanh hơn viết thêm instruction.

## How it works

- Model đọc ví dụ như một phần của context và bắt chước pattern của chúng.
- Mỗi ví dụ tốn token ở **mọi** call và chiếm context budget → trade-off chất lượng/chi phí.

| Mode | Khi dùng |
|---|---|
| Zero-shot | Task đơn giản, output shape hiển nhiên |
| One-shot / multi-shot | Output có cấu trúc, casing hoặc edge case mà mô tả cứ bị bỏ sót |

Nguyên tắc: thêm **lượng prompt nhỏ nhất** cho kết quả ổn định.

### Tương tác với model choice

- Model mạnh hơn thường làm được zero-shot việc mà model nhỏ cần vài ví dụ.
- Thêm ví dụ có thể cho phép dùng **model rẻ hơn**.
- Quyết định cùng lúc: bắt đầu với model đơn giản nhất và ít ví dụ nhất đạt eval; chỉ thêm capability hoặc ví dụ khi eval yêu cầu.

## Important terminology

| Term | Giải thích |
|---|---|
| Worked example | Cặp input → output mẫu trong prompt |
| Shot | Một ví dụ; "few-shot" = vài ví dụ |
| In-context learning | Model dùng thông tin trong prompt (ví dụ) mà không thay đổi weights |

## Example

```xml
Chuẩn hóa tên sản phẩm thành kebab-case, bỏ dung lượng.

<examples>
  <example><input>iPhone 15 Pro Max 256GB</input><output>iphone-15-pro-max</output></example>
  <example><input>Galaxy S24 Ultra (512 GB)</input><output>galaxy-s24-ultra</output></example>
</examples>

<input>MacBook Air M3 13" 512GB</input>
```

XML tags tách ví dụ khỏi input thật. Minh họa, chưa chạy thật.

## When to use / when not to use

- **Thêm ví dụ** khi eval cho thấy lỗi format/edge case lặp lại.
- **Không** thêm ví dụ "cho chắc" vào route volume lớn: chi phí nhân theo số request.
- Nếu chỉ cần JSON đúng schema, **structured outputs** (`output_config.format`) đảm bảo schema chắc hơn ví dụ.

## Trade-offs and limitations

- Ví dụ tăng token mọi call (prompt caching giảm chi phí phần prefix cố định, nhưng không giảm context chiếm dụng).
- Model có thể bắt chước quá mức: copy nội dung, độ dài, hoặc đặc điểm ngẫu nhiên chung của các ví dụ.
- Ví dụ sai sẽ bị bắt chước cả lỗi.

Gợi ý chọn ví dụ (kiến thức chung): đa dạng, phủ edge case thật, đúng tuyệt đối.

## Common misconceptions

- "Few-shot là fine-tuning." Sai.
- "Càng nhiều ví dụ càng tốt." Không: thêm khi eval cần.
- "Prompt chưa đúng thì viết thêm instruction." Thường một ví dụ đúng hiệu quả hơn.

## Related concepts

- Prompting Craft (#40): system prompt, XML tags, few-shot, output constraints. Wiki: [System Prompts, XML, Few-shot, and Output Constraints](https://github.com/dev-nguyenhoanganh/ai-learning-lab/wiki/System-Prompts-XML-Few-shot-and-Output-Constraints).
- [Claude Model Family](claude-model-family.md): đòn bẩy chọn model.
- [Tokens and Context Window](tokens-and-context-window.md): ví dụ ăn vào ngân sách context.
- Wiki: [Prompting Modes](https://github.com/dev-nguyenhoanganh/ai-learning-lab/wiki/Prompting-Modes).
- Exam skill liên quan (giả thuyết): D6.2 (zero/single/multi-shot trong prompt revision), D5.3. Xem `certification/claude-developer-foundations/exam-blueprint.md`.

## Sources

- Bài "Prompting Modes", Module 1: MSO Foundations (khóa Developer, Anthropic); ghi chú trong issue #53.
- https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/overview
- Gợi ý chọn ví dụ và "in-context learning": kiến thức chung, không trích từ tài liệu Anthropic.
- Accessed: 2026-11-30
