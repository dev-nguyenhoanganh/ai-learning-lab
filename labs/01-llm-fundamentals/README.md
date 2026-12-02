# 01 — LLM Fundamentals

Dùng request thật để kiểm chứng các claim nền tảng trong hai note [Tokens and Context Window](../../knowledge-base/fundamentals/tokens-and-context-window.md) và [Claude API Access Patterns](../../knowledge-base/fundamentals/claude-api-access-patterns.md): response có những trường nào, vì sao HTTP 200 chưa chắc là thành công, vì sao model "quên", và token thực sự được đếm ra sao.

## Exam skills (blueprint IDs)

Xem [exam-blueprint.md](../../certification/claude-developer-foundations/exam-blueprint.md) (Exam Guide v1.1).

| ID | Lab này phục vụ thế nào |
|---|---|
| **D2.1** Messages API Mechanics | Chính: cấu trúc message và `content` blocks, `stop_reason`, `stop_sequence`, `usage` (E1, E2) |
| **D5.1** Generation Mechanics and Model Options | Chính: token, chi phí tính theo token, model stateless (E2, E3) |
| D2.4 Integration Resilience | Phụ: output bị cụt vẫn trả HTTP 200, phải kiểm tra `stop_reason` mới biết (E1) |

Hoàn thành lab chưa có nghĩa là đã xong domain. Bằng chứng là log trong `experiments/` cùng phần trả lời Exercises.

## Learning objectives

Sau lab, bạn tự chứng minh được (hoặc bác bỏ) bằng dữ liệu:

1. Response 200 chưa chắc dùng được. Phải đọc `stop_reason` (`end_turn` / `max_tokens` / `stop_sequence`) trước khi dùng output.
2. Model **stateless**. Ứng dụng phải gửi lại lịch sử ở mỗi lượt, nên `input_tokens` tăng dần theo số lượt.
3. "4 ký tự/token" chỉ là ước lượng. Tỷ lệ này khác nhau giữa tiếng Anh, tiếng Việt và code. Muốn có số chính xác thì đo bằng `count_tokens`.
4. System prompt cũng là input token, nên cũng bị tính tiền ở mọi request.

## Prerequisites

- Đã đọc hai note ở trên.
- Biết cơ bản `async/await` và TypeScript.
- Node.js ≥ 22.18, để chạy `.ts` trực tiếp nhờ *type stripping* mà không cần build.
- Một Anthropic API key. Chỉ E1–E3 cần key, `npm test` thì không.

## Hypothesis or question

> Ghi dự đoán **trước khi chạy** vào file experiment tương ứng. Phần học chính là so sánh dự đoán với kết quả.

- E1: ở biến thể `max_tokens: 20`, API trả HTTP status gì? `stop_reason` là gì? Ở biến thể stop sequence, chuỗi `"4."` có xuất hiện trong text trả về không?
- E2: không kèm lịch sử thì model trả lời "Tên tôi là gì?" ra sao? Khi gửi lại lịch sử, `input_tokens` tăng tuyến tính, nhanh hơn, hay chậm hơn qua 4 lượt?
- E3: tiếng Việt có dấu tốn nhiều token hơn hay ít hơn tiếng Anh cho cùng nội dung? `count_tokens` và `usage.input_tokens` có khớp nhau tuyệt đối không?

## Theory

Toàn bộ lý thuyết nằm trong `knowledge-base/`, lab này không chép lại:

- [tokens-and-context-window.md](../../knowledge-base/fundamentals/tokens-and-context-window.md): token, tokenizer, context window, hai hành vi khi chạm trần.
- [claude-api-access-patterns.md](../../knowledge-base/fundamentals/claude-api-access-patterns.md): SDK hay raw REST, sync hay streaming.

Một điểm riêng của lab, lấy từ tài liệu SDK (`claude-api` skill): **Haiku 5.5 bật adaptive thinking mặc định.** Nếu để thinking bật, output token gồm cả thinking, và `max_tokens: 20` có thể bị tiêu hết vào thinking trước khi có text. Vì vậy [client.ts](src/client.ts) tắt thinking (`{ type: "disabled" }`) khi model là Haiku 5.5. Haiku 5.5 chỉ cho tắt thinking ở effort `high` trở xuống, mà effort mặc định là `medium`. Với model khác, field này không được gửi đi, vì Opus 5.5 trả 400 nếu bạn cố tắt thinking. Thinking là chủ đề của [lab 04](../04-extended-thinking/).

## Implementation plan

```text
src/
├── client.ts               # client dùng chung, MODEL từ env, tắt thinking cho Haiku 5.5, báo lỗi credential dễ hiểu
├── messages.ts             # hàm thuần: extractText, isTruncated, appendExchange, charsPerToken
├── messages.test.ts        # test offline (node:test)
├── e1-response-anatomy.ts  # 1 prompt × 3 cách kết thúc
├── e2-statelessness.ts     # đối chứng không lịch sử + hội thoại 4 lượt
└── e3-token-counting.ts    # count_tokens: Anh / Việt / code, system prompt, so với usage
experiments/                # tạo log khi chạy thật (theo templates/experiment/README.md)
```

Các quyết định thiết kế:

- **Model mặc định là `claude-haiku-5-5`.** Lab này đo cơ chế của API chứ không đo chất lượng câu trả lời, nên dùng model rẻ nhất. Đổi model bằng `$env:MODEL`.
- **Không dùng streaming.** Mọi response đều ngắn. Thứ tự streaming event nằm ở issue riêng (#62).
- **Không chạy thí nghiệm "input vượt context window → 400".** Muốn tái hiện phải gửi khoảng 1M token, tốn tiền mà không học thêm được gì so với đọc note. Phần này chuyển thành Exercise 4.
- **`appendExchange` gửi lại nguyên `content` của assistant**, không chỉ text, để thói quen này dùng được luôn khi sang tool use và thinking (lab 04).

## Setup

```powershell
cd labs/01-llm-fundamentals
npm install
```

Đặt API key cho phiên terminal hiện tại. Không ghi key vào file nào trong repo.

```powershell
$env:ANTHROPIC_API_KEY = "<your key>"
```

Tùy chọn: `$env:MODEL = "claude-sonnet-5-5"` để so sánh tokenizer hoặc hành vi giữa các model.

## Run

```powershell
npm test      # offline, không tốn tiền
npm run e1    # 3 request
npm run e2    # 5 request
npm run e3    # 5 request count_tokens + 1 request max_tokens: 1
```

Chi phí ước tính: Haiku 5.5 tính $0.10 / $0.50 cho mỗi MTok input / output (bảng giá cache ngày 2026-11-03 trong SDK skill). Cả 3 thí nghiệm chỉ dùng vài nghìn token, tức dưới $0.01. Số chính xác hãy lấy từ `usage` mà script in ra.

## Expected result

Dưới đây là kỳ vọng **theo tài liệu**, chưa được kiểm chứng trên máy này:

| Thí nghiệm | Kỳ vọng |
|---|---|
| E1 (a) | `stop_reason: end_turn`, `stop_sequence: null`, đủ 6 hành tinh |
| E1 (b) | Vẫn **HTTP 200**, `stop_reason: max_tokens`, `output_tokens` = 20, text bị cắt giữa chừng, `isTruncated() === true` |
| E1 (c) | `stop_reason: stop_sequence`, `stop_sequence: "4."`, text dừng sau mục 3 và **không chứa** `"4."` |
| E2 phần 1 | Model nói nó không biết tên bạn |
| E2 phần 2 | Lượt 2 trả lời đúng "An". `input_tokens` tăng ở mỗi lượt vì gồm cả câu trả lời cũ |
| E3 phần 1 | `chars/token` khác nhau giữa 3 mẫu, và ước lượng 4 chars/token lệch so với số thật |
| E3 phần 2 | Chênh lệch > 0: system prompt có tính token |
| E3 phần 3 | `count_tokens` bằng hoặc rất gần `usage.input_tokens`. **Open question:** nếu lệch thì lệch bao nhiêu và vì sao? Ghi lại số thật |

## Observations

TBD: ghi vào `experiments/e1-response-anatomy.md`, `e2-statelessness.md`, `e3-token-counting.md` sau khi chạy.

## Failure cases and limitations

- **Output không deterministic.** Ở E1 (c), model có thể không viết `"4."` đúng định dạng, và khi đó `stop_reason` sẽ là `end_turn`. Đây cũng là một quan sát đáng ghi lại: stop sequence khớp theo chuỗi ký tự, không theo ý nghĩa.
- **Số token gắn với model.** Tokenizer khác nhau giữa các thế hệ model, nên kết quả E3 chỉ đúng cho model bạn đã chạy. Hãy ghi model vào log.
- **Bản demo không phản ánh nội bộ model.** Lab chỉ quan sát hành vi qua API, không cho biết model xử lý token bên trong như thế nào.
- **E2 chỉ có 4 lượt.** Muốn thấy context window thực sự đầy cần hàng trăm lượt hoặc tài liệu lớn (xem D6.1).

## What I learned

TBD: điền sau khi chạy và trả lời Exercises.

## Exercises

1. **Dự đoán trước, chạy sau.** Điền mục *Expected result* trong từng file experiment trước khi chạy. Sau khi chạy, đánh dấu những chỗ đoán sai và giải thích vì sao.
2. **Code review.** Một đồng nghiệp viết `const answer = res.content[0].text; return answer;` cho một chatbot. Hãy chỉ ra ít nhất 2 tình huống đoạn code này sai hoặc lỗi kiểu dữ liệu (gợi ý: E1 (b), và chuyện gì xảy ra khi bật thinking hoặc tool use).
3. **Chi phí hội thoại.** Từ bảng của E2, viết công thức gần đúng cho tổng input token sau N lượt nếu mỗi lượt user + assistant thêm khoảng T token. Tổng tăng tuyến tính hay bậc hai theo N? Liên hệ với prompt caching (D5.3) và compaction (D6.1).
4. **Suy luận, không chạy.** Một request có input 1.200.000 token gửi tới model có context window 1M. API trả gì, trước hay sau khi sinh output? Retry nguyên request đó có ích không? Hãy so với trường hợp input vừa nhưng output chạm trần (xem bảng "hai hành vi ở biên" trong note).
5. **Mở rộng E3 (tùy chọn).** Chạy lại E3 với `$env:MODEL = "claude-sonnet-5-5"` rồi so sánh `input_tokens` của cùng mẫu. Khác nhau thì nói lên điều gì về việc hard-code ngân sách token?

## References

- [knowledge-base/fundamentals/tokens-and-context-window.md](../../knowledge-base/fundamentals/tokens-and-context-window.md)
- [knowledge-base/fundamentals/claude-api-access-patterns.md](../../knowledge-base/fundamentals/claude-api-access-patterns.md)
- https://platform.claude.com/docs/en/api/messages
- https://platform.claude.com/docs/en/build-with-claude/token-counting
- Tài liệu bundled của `claude-api` skill (Claude Code 2.1.334): mục TypeScript README › Stop Reasons, Multi-Turn Conversations, Token Counting; bảng Thinking & Effort (hàng Claude Haiku 5.5); bảng Current Models. Accessed: 2026-12-02
- SDK: `@anthropic-ai/sdk` 1.16.0 (`StopReason`, `MessageCountTokensParams`, `ThinkingConfigParam`)
