# Claude API Access Patterns

## Short definition

Cách developer truy cập Claude, theo ba trục:

1. **Gọi bằng gì:** official **SDK** hay **raw REST** (cùng một HTTP API, cùng model).
2. **Nhận response thế nào:** **synchronous** (chờ trọn) hay **streaming** (từng mảnh qua SSE).
3. **Xử lý khối lượng lớn:** **async client** (concurrency không block) hay **Message Batches API** (bulk offline, rẻ hơn).

## Problem it solves

Chọn sai pattern không làm code hỏng ngay, nhưng gây UX tệ (chờ màn hình trắng), tốn tiền (chạy realtime thứ có thể chờ), hoặc nghẽn app (block thread khi chờ API).

## How it works

### SDK vs raw REST

- API gốc: `POST https://api.anthropic.com/v1/messages` với header `x-api-key`, `anthropic-version`, body JSON.
- SDK (Python, TypeScript, Java, Go, Ruby, C#, PHP) là lớp mỏng: authentication, dựng request, **retry** (mặc định 2 lần cho 408/409/429/5xx và lỗi kết nối), parse response có type, typed exceptions, helper cho stream.
- SDK không cho model khả năng gì thêm. Dùng raw REST khi không có SDK, trong shell script, hoặc để debug request.

### Synchronous vs streaming

| | Synchronous | Streaming |
|---|---|---|
| Hoạt động | Chờ trọn response | Nhận từng mảnh khi model sinh |
| Hợp với | Response ngắn, backend job | Response dài, có người đang xem |
| Code | Đơn giản | Ghép mảnh thành message cuối (SDK có `finalMessage()`) |

- Streaming dùng **server-sent events (SSE)** trên cùng HTTP connection.
- Thứ tự event: `message_start` → (`content_block_start` → `content_block_delta`… → `content_block_stop`) mỗi block → `message_delta` (`stop_reason`, usage) → `message_stop`.
- Request `max_tokens` lớn hoặc chạy lâu nên stream để tránh HTTP timeout.

### Async client vs Message Batches

| | Async client | Message Batches API |
|---|---|---|
| Giải quyết | Concurrency, không block app | Bulk offline, chi phí |
| Latency | Realtime | Tới 24 giờ (thời hạn hết hạn, không phải SLA) |
| Giá | Như thường | Giảm 50% mọi token (cộng dồn với prompt caching) |
| Python | `AsyncAnthropic` | `client.messages.batches.create(...)` |
| TypeScript | Client `Anthropic` vốn Promise-based, không có class async riêng | `client.messages.batches.create(...)` |
| Thứ tự kết quả | Theo request | **Bất kỳ**: map bằng `custom_id` |

Batch flow: tạo batch → nhận ID → poll `processing_status` tới `ended` → đọc kết quả.

## Important terminology

| Term | Giải thích |
|---|---|
| SSE (server-sent events) | Chuẩn HTTP cho server đẩy event một chiều qua response không đóng (`text/event-stream`) |
| Async/await, non-blocking | Chờ I/O mà không giữ thread, app làm việc khác được |
| Message Batches API | Endpoint xử lý nhiều request offline với giá thấp hơn |
| `custom_id` | ID do bạn đặt cho mỗi request trong batch để ghép kết quả |

## Example

```ts
import Anthropic from "@anthropic-ai/sdk";
const client = new Anthropic();

// Streaming cho UI
const stream = client.messages.stream({
  model: "claude-sonnet-5-5",
  max_tokens: 64000,
  messages: [{ role: "user", content: "Viết bài blog 2.000 từ về SSE" }],
});
stream.on("text", (t) => process.stdout.write(t));
const final = await stream.finalMessage();
```

Minh họa, chưa chạy thật.

## When to use / when not to use

| Tình huống | Pattern |
|---|---|
| Chatbot, người dùng đang xem | Streaming |
| Phân loại một ticket trong API backend | Synchronous |
| Web server xử lý nhiều request đồng thời | Async client (có giới hạn concurrency để tránh 429) |
| Eval run hằng đêm, backfill, bulk job | Message Batches |
| Tính năng người dùng đang chờ | **Không** dùng Batches |

## Trade-offs and limitations

- Streaming: UX tốt hơn nhưng code phức tạp hơn, phải xử lý stream bị ngắt (Module 2, D2.4).
- Async client: tăng throughput nhưng dễ chạm rate limit nếu không giới hạn concurrency.
- Batches: rẻ nhưng chậm và không đoán trước thời gian hoàn thành.

## Common misconceptions

- "SDK gọi model tốt hơn REST." Sai: cùng API, cùng model.
- "Async client nhanh hơn/rẻ hơn." Sai: chỉ không block app.
- "Batches = async client." Sai: endpoint riêng, offline, giảm 50%.
- "TypeScript cần `AsyncAnthropic`." Không có class đó trong TS SDK.
- "Streaming tốn thêm tiền." Sai: giá theo token như nhau.

## Related concepts

- [Tokens and Context Window](tokens-and-context-window.md): `stop_reason` cần kiểm tra cả khi stream.
- [Extended Thinking](extended-thinking.md): thứ tự event khi stream thinking.
- Integration resilience (D2.4): xử lý streaming event, retry theo error class.
- Wiki: [1.5 Technical Substrate](https://github.com/dev-nguyenhoanganh/ai-learning-lab/wiki/1.5-Technical-Substrate).
- Exam skill liên quan (giả thuyết): D2.1 (streaming, chọn realtime hay batch), D2.4, D5.3. Xem `certification/claude-developer-foundations/exam-blueprint.md`.

## Sources

- Bài "Technical Substrate", Module 1: MSO Foundations (khóa Developer, Anthropic); ghi chú trong issue #54.
- https://platform.claude.com/docs/en/api/client-sdks
- https://platform.claude.com/docs/en/build-with-claude/streaming
- https://platform.claude.com/docs/en/build-with-claude/batch-processing
- Retry mặc định, mức giảm 50%, thứ tự kết quả batch, `AsyncAnthropic`: lấy từ bản tóm tắt tài liệu trong skill `claude-api` (cache 2026-11-03), chưa đối chiếu nguyên văn.
- Phần giải thích SSE: kiến thức chung về web.
- Accessed: 2026-11-30
