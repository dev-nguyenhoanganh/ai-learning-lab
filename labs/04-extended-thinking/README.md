# 04 — Extended Thinking

Kiểm chứng bằng request thật các claim trong note [Extended Thinking](../../knowledge-base/fundamentals/extended-thinking.md): response có hình dạng thế nào, `effort` thay đổi gì, và carry-back rule hoạt động ra sao trong tool loop.

## Exam skills (blueprint IDs)

Xem [exam-blueprint.md](../../certification/claude-developer-foundations/exam-blueprint.md) (Exam Guide v1.1).

| ID | Lab này phục vụ thế nào |
|---|---|
| **D5.1** Generation Mechanics and Model Options | Chính: adaptive thinking, effort levels (E1, E2) |
| D2.1 Messages API Mechanics | Cấu trúc content blocks, thinking trong tool use (E1, E3) |
| D2.4 Integration Resilience | Phân biệt lỗi `400 invalid_request` do vi phạm carry-back, không retry mù (E3) |
| D5.3 Cost Diagnosis and Optimization | Đọc `usage.output_tokens_details.thinking_tokens` (E1, E2) |

Hoàn thành lab chưa có nghĩa là đã xong domain. Bằng chứng là log trong `experiments/` cùng phần trả lời Exercises.

## Learning objectives

Sau lab, bạn tự chứng minh được (hoặc bác bỏ) bằng dữ liệu:

1. Khi model suy luận, `content[0]` không phải câu trả lời. Với `display` mặc định, block `thinking` vẫn có mặt nhưng chuỗi `thinking` rỗng.
2. `effort` thay đổi thinking tokens, latency và độ đúng. Task dễ không được lợi gì khi tăng effort.
3. Trong tool loop, lượt assistant phải được gửi lại nguyên vẹn. Sửa `signature` thì request bị từ chối.
4. Lọc theo `type === "thinking"` làm rơi `redacted_thinking`. Điểm này chỉ kiểm bằng test offline, vì lab không có cách chủ động khiến API trả `redacted_thinking`.

## Prerequisites

- Đã đọc note [Extended Thinking](../../knowledge-base/fundamentals/extended-thinking.md).
- Biết cơ bản `async/await` và TypeScript.
- Node.js ≥ 22.18. Máy hiện tại dùng v24.12.0, chạy `.ts` trực tiếp nhờ *type stripping*, nên không cần build.
- Một Anthropic API key (chỉ cần cho E1–E3, `npm test` không cần).

## Hypothesis or question

> Ghi dự đoán **trước khi chạy**, vào file experiment tương ứng. So sánh dự đoán với kết quả mới là phần học chính.

- E1: `content[0].type` là gì? Với `display` mặc định, `thinking` dài bao nhiêu ký tự? `thinking_tokens` giữa mặc định và `summarized` có khác nhau nhiều không? `thinking: { type: "disabled" }` có bị từ chối không?
- E2: ở mức effort nào thì bài xếp chỗ bắt đầu đúng ổn định? Với bài phân loại, effort `high` có tốn token hơn `low` mà không đúng hơn không?
- E3: biến thể (b) *stripped* và (c) *tampered* có bị 400 không? Nếu có thì error message nói gì?

## Theory

Toàn bộ lý thuyết nằm trong [knowledge-base/fundamentals/extended-thinking.md](../../knowledge-base/fundamentals/extended-thinking.md). Hai điểm cần biết thêm cho lab này, lấy từ tài liệu SDK (`claude-api` skill, tham chiếu SDK `@anthropic-ai/sdk` 1.14.0):

- **Model mặc định là Haiku 5.5, và hành vi `disabled` khác nhau theo model.** Lab mặc định dùng `claude-haiku-5-5` ($0.10 / $0.50 mỗi MTok, so với $4 / $20 của Opus 5.5). Cả hai model đều bật adaptive thinking khi không đặt `thinking`, đều trả 400 với `budget_tokens`, và đều có effort mặc định là `medium`. Khác biệt: Haiku 5.5 **chấp nhận** `{ type: "disabled" }` ở effort `low`/`medium`/`high` (400 ở `xhigh`/`max`), còn Opus 5.5 trả 400 ở **mọi** mức effort. Vì vậy kết quả E1 "disabled" phụ thuộc vào model; chạy lại với `MODEL=claude-opus-5-5` để thấy cả hai phía. E2 so sánh các mức effort vì effort là núm điều chỉnh chính trên cả hai model.
- **Preserved thinking.** Trên Opus 5.5 và Haiku 5.5, `signature` của thinking block gắn với model và với phần hội thoại phía trước nó. Theo tài liệu SDK, việc *bỏ* block từ đầu history có thể được chấp nhận, còn *sửa* block thì bị từ chối. Mức enforcement còn phụ thuộc vào ngày tạo account (từ 2026-08-31). Điều này **chưa khớp hoàn toàn** với câu "bỏ block → 400" trong note, nên E3 (b) là một hypothesis thật: kết quả chạy sẽ quyết định note cần sửa chỗ nào.

## Implementation plan

```text
src/
├── client.ts          # client dùng chung, MODEL từ env, thông báo lỗi credential dễ hiểu
├── blocks.ts          # hàm thuần: extractText, reasoningBlocks, assistantTurn, thinkingTokens
├── tasks.ts           # 2 task + bộ chấm deterministic (bài xếp 6 ghế có đúng 1 lời giải)
├── blocks.test.ts     # test offline (node:test)
├── e1-response-shape.ts
├── e2-effort-sweep.ts
└── e3-carry-back.ts
experiments/           # tạo log khi chạy thật (dùng templates/experiment/README.md)
```

Các quyết định thiết kế:

- **Chấm bằng code, không dùng LLM.** Bài xếp chỗ được kiểm tra bằng cách chạy lại các ràng buộc. Prompt và grader dùng chung một mảng `CONSTRAINTS` nên không thể lệch nhau. Test brute-force xác nhận bài có đúng 1 lời giải.
- **Không dùng streaming.** `max_tokens: 16000` vẫn an toàn với non-streaming, và lab cần `usage` cuối cùng hơn là từng event. Thứ tự streaming event để lại làm exercise.
- **Không bật refusal fallback.** Haiku 5.5 không có server-side fallback (gửi danh sách `fallbacks` sẽ bị 400). Với Opus 5.5, hướng dẫn SDK khuyên bật `fallbacks` trong production, nhưng lab này cố ý tắt vì fallback sang model khác sẽ làm bẩn số đo. Script in `stop_reason`, nên nếu gặp `refusal` thì bạn thấy ngay.
- **Tool giả lập.** `get_weather` trả JSON cố định, vì E3 đo hành vi của API chứ không cần dữ liệu thật.

## Setup

```powershell
cd labs/04-extended-thinking
npm install
```

Đặt API key cho phiên terminal hiện tại. Không ghi key vào file nào trong repo.

```powershell
$env:ANTHROPIC_API_KEY = "<your key>"
```

Tùy chọn: `$env:MODEL = "claude-opus-5-5"` để đổi model (mặc định `claude-haiku-5-5`), `$env:REPEATS = "3"` để E2 chạy mỗi ô 3 lần.

## Run

```powershell
npm test      # offline, không tốn tiền
npm run e1    # 3 request (với Opus 5.5, request "disabled" bị 400 nên không sinh output)
npm run e2    # 6 × REPEATS request
npm run e3    # 1–3 request lượt đầu + 3 request lượt hai
```

Chi phí ước tính (bảng giá cache ngày 2026-11-03 trong SDK skill): Haiku 5.5 tính $0.10 / $0.50 cho mỗi MTok input / output khi prompt ≤ 100K token; Opus 5.5 tính $4 / $20. Chạy cả 3 thí nghiệm với `REPEATS=1` sinh khoảng vài chục nghìn output token, tức cỡ vài cent với Haiku 5.5 và dưới $1 với Opus 5.5. Con số chính xác hãy lấy từ `usage` mà script in ra.

## Expected result

Dưới đây là kỳ vọng **theo tài liệu**, chưa được kiểm chứng trên máy này:

| Thí nghiệm | Kỳ vọng |
|---|---|
| E1 default | `content[0].type === "thinking"`, `thinkingChars: 0`, có `signature`, `content[0].text` là `undefined` |
| E1 summarized | `thinkingChars > 0`; `thinking_tokens` cùng bậc với default (chi phí không phụ thuộc `display`) |
| E1 disabled | Haiku 5.5: OK, không có block `thinking`. Opus 5.5: `HTTP 400`, message gợi ý dùng `adaptive` + `output_config.effort` |
| E2 | thinking tokens và latency tăng dần từ low → high; bài dễ đúng ở mọi mức |
| E3 (a) | OK, `stop_reason: end_turn` |
| E3 (c) | `HTTP 400` về `signature` |
| E3 (b) | **Chưa biết**, xem Theory |

## Observations

TBD: ghi vào `experiments/e1-response-shape.md`, `e2-effort-sweep.md`, `e3-carry-back.md` sau khi chạy.

## Failure cases and limitations

- **Adaptive thinking không đảm bảo luôn có thinking block.** Ở effort thấp, model có thể không suy luận gì. E3 thử tối đa 3 lần rồi dừng kèm thông báo.
- **Một lần chạy không phải là thống kê.** Output không deterministic. Hãy dùng `REPEATS` trước khi kết luận về độ đúng.
- **Latency đo từ máy client**, nên gồm cả mạng và thời gian xếp hàng của API.
- **Kết quả gắn với model và thời điểm.** Hãy ghi model, ngày chạy và version SDK vào mỗi log.
- **E3 (b)** còn phụ thuộc vào việc account có bị enforce preserved thinking hay không (xem Theory), nên kết quả trên account khác có thể khác.

## What I learned

TBD: điền sau khi chạy và trả lời Exercises.

## Exercises

1. **Dự đoán trước, chạy sau.** Điền mục *Expected result* trong từng file experiment trước khi chạy. Sau khi chạy, đánh dấu những chỗ đoán sai và giải thích vì sao.
2. **Chi phí.** Từ log E2, tính chi phí output của bài khó ở `low` và ở `high`. Nếu route này chạy 10.000 lần/ngày, chọn effort nào? Nếu effort `low` sai 1/3 số lần thì sao? (Gợi ý: tính chi phí trên mỗi task *đúng*, không phải trên mỗi request.)
3. **Code review.** Một đồng nghiệp viết: `messages.push({ role: "assistant", content: res.content.filter(b => b.type !== "thinking") })` "để tiết kiệm context". Hãy chỉ ra 2 lỗi (gợi ý: E3 và `blocks.test.ts`).
4. **Mở rộng E3 (tùy chọn).** Thêm biến thể (d): sửa một chữ trong tin nhắn `user` *đầu tiên* nhưng giữ nguyên thinking block, rồi gửi lại. Đọc mục preserved thinking trong tài liệu về `thinking.block_binding.prefix_mismatch_behavior` (beta `thinking-binding-controls-2026-08-01`) trước khi viết code.
5. **Streaming (tùy chọn).** Viết `e4-streaming.ts` in thứ tự event (`content_block_start`, `thinking_delta`, `signature_delta`, `text_delta`) và đối chiếu với note.

## References

- [knowledge-base/fundamentals/extended-thinking.md](../../knowledge-base/fundamentals/extended-thinking.md): lý thuyết và nguồn chính thức
- https://platform.claude.com/docs/en/build-with-claude/extended-thinking
- https://platform.claude.com/docs/en/build-with-claude/effort
- Tài liệu bundled của `claude-api` skill (Claude Code 2.1.330): mục TypeScript README › Extended Thinking, và model migration › Migrating to Claude Opus 5.5 (breaking change 1 và 3). Accessed: 2026-11-30
- Tài liệu bundled của `claude-api` skill (Claude Code 2.1.334): model migration › Migrating to Claude Haiku 5.5 (thinking on by default, breaking change 1 và 5, effort, safeguards). Accessed: 2026-12-02
- SDK: `@anthropic-ai/sdk` 1.14.0, `resources/messages/messages.d.ts` (`ThinkingConfigAdaptive`, `OutputConfig`, `OutputTokensDetails`)
