# Context Engineering

## Short definition

**Context engineering** (thiết kế context): quyết định **từ trước** thứ gì được đưa vào context window của mỗi request, thứ gì chỉ vào dưới dạng **tóm tắt**, và thứ gì **không bao giờ** vào. Mục tiêu là giữ một phiên nhiều lượt nằm trong ngân sách token mà không mất tính liên tục của tác vụ.

Context window là một ngân sách cố định (xem [Tokens and Context Window](tokens-and-context-window.md)). Context engineering là cách **tiêu** ngân sách đó.

## Problem it solves

Trong agent loop, mỗi `tool_result` được nối vào lịch sử và nằm đó đến hết phiên. Model **stateless**, nên mỗi request gửi lại toàn bộ lịch sử. Sau 10–20 lần gọi tool, cửa sổ (hoặc ngân sách nhóm tự đặt) đầy rất nhanh.

- **API không tự cắt tin nhắn cũ.** Input lớn hơn window thì bị từ chối (400) trước khi sinh. Cắt hay tóm tắt là việc của ứng dụng, hoặc của tính năng compaction / context editing nếu bạn bật.
- **Triệu chứng khó nhận ra:** agent thường **kém dần** (chọn sai tool, phân tích thiếu) trước khi có lỗi rõ ràng, vì tool output chen lấn system prompt và chỉ dẫn ban đầu.
- **Dev không thấy, production thấy:** fixture ngắn, ít lượt; dữ liệu thật dài hơn nhiều và nhiều lượt hơn.

## How it works

### Bốn chiến lược giữ ngân sách

| Chiến lược | Làm gì | Khi nào dùng | Mất gì |
|---|---|---|---|
| **Pruning** | Tua lại một tin nhắn trước, bỏ phần hội thoại phía sau | Claude đi sai hướng, hoặc có một đống debug vô ích | Mọi điều học được sau điểm tua lại |
| **Compaction** | Tóm tắt lịch sử thành bản ngắn hơn | Sắp chạm trần nhưng vẫn làm tiếp cùng tác vụ | Chi tiết không có trong bản tóm tắt |
| **Clearing** | Bắt đầu phiên mới với context rỗng | Tác vụ mới khác hẳn, context cũ chỉ gây nhiễu | Toàn bộ context; thứ cần nhớ phải lưu ở nơi bền vững như `CLAUDE.md` |
| **Subagent handoff** | Giao tác vụ con cho agent có context riêng, chỉ nhận lại bản tóm tắt | Tác vụ con độc lập, nhất là khám phá: tìm thì dài, câu trả lời thì ngắn | Không thấy subagent đi đến kết luận như thế nào |

```text
Tác vụ tiếp theo có liên quan tới việc đang làm không?
├─ Không → Clearing
└─ Có
   ├─ Vừa đi sai hướng / debug vô ích → Pruning
   ├─ Sắp chạm trần, vẫn cần những gì đã học → Compaction
   └─ Có một phần việc độc lập, nhiều bước đọc/tìm → Subagent handoff
```

### Tương ứng trong công cụ

| | Claude Code | Claude API |
|---|---|---|
| Pruning | `/rewind` (checkpointing) | Tự cắt mảng `messages` về một điểm trước |
| Compaction | `/compact` | **Server-side compaction** (edit `compact_20260112`; beta header `compact-2026-01-12` và ngưỡng kích hoạt mặc định khoảng 150K token là **UNVERIFIED**), hoặc tự tóm tắt ở client |
| Clearing | `/clear` | Mảng `messages` mới |
| Subagent | Subagent / Agent tool | Tự dựng: một request riêng với system prompt và tác vụ hẹp |
| Xoá tool output cũ | `TBD` (chưa xác minh) | **Context editing** (beta `context-management-2025-06-27`, strategy `clear_tool_uses_20250919`) |

- Đã thấy trong trang docs Context editing (2026-12-04): beta `context-management-2025-06-27`, `clear_tool_uses_20250919`, `compact_20260112`. Chưa tìm thấy nguyên văn beta header `compact-2026-01-12` và ngưỡng mặc định 150K (ví dụ trong docs chỉ ghi "raise to 150000 when the task needs more context"), nên để **UNVERIFIED**. Giá trị beta dễ đổi, kiểm tra lại docs lúc dùng.
- **Compaction tóm tắt, context editing xoá.** Context editing gỡ các tool result cũ trước khi model đọc, không viết bản tóm tắt nào.
- **Server-side compaction:** phải nối **toàn bộ `response.content`** vào lịch sử, không chỉ phần text. API dùng block `compaction` trong đó để thay phần lịch sử đã nén. Chỉ lấy text thì mất trạng thái compaction mà không báo lỗi.

### Chất lượng compaction = chất lượng summarizer prompt

Khi tự tóm tắt, chính bạn viết summarizer prompt, và prompt đó quyết định agent còn biết gì ở các lượt sau.

| Summarizer prompt | Kết quả |
|---|---|
| "Tóm tắt cuộc hội thoại đến giờ" | Chung chung; dễ mất file đã sửa, quyết định đã chốt, lỗi đã gặp |
| "Tóm tắt, **giữ lại mọi đường dẫn file đã sửa, mọi quyết định đã đưa ra, mọi lỗi đã gặp và cách giải quyết**" | Agent dùng tiếp được |

### Subagent handoff

Khi tác vụ quá lớn cho một cửa sổ, **phân rã tác vụ** thay vì tìm cửa sổ lớn hơn. Mỗi subagent nhận: phạm vi rõ ràng, context tối thiểu (chỉ kết quả trước đó có liên quan trực tiếp), đúng những tool nó cần, và **exit condition** rõ ràng. Agent cha chỉ thu kết quả, nên chi phí mỗi lượt của nó thấp.

### Hai đòn bẩy chi phí: prompt caching và token counting

Bốn chiến lược trên quản lý **cái gì vào** context. Hai tính năng này giảm **tiền phải trả** cho phần đã nằm trong đó, hoặc **đo trước** khi gửi.

- **Prompt caching:** cache **stable prefix**. Thứ tự render là `tools` → `system` → `messages`; khác một byte ở prefix là mọi thứ phía sau bị miss. Đánh dấu bằng `cache_control: { type: "ephemeral" }`, tối đa **4 breakpoint** mỗi request. Kiểm tra bằng `usage.cache_read_input_tokens`; luôn bằng 0 nghĩa là có thứ làm prefix thay đổi (ví dụ timestamp trong system prompt).
- **Token counting:** `POST /v1/messages/count_tokens` (SDK: `client.messages.countTokens`) nhận cùng body như `messages.create`, trả số token mà không chạy inference. Lúc dev, đo với **tool output thật lớn nhất** tìm được. Trên production, dùng làm cổng chặn: sắp vượt ngân sách thì prune hoặc compact trước khi gửi.

### Chọn model trước

Model đặt "mặt sàn" cho chi phí và tốc độ, nên chọn model trước khi tối ưu context. Quy trình chọn tier dựa trên eval (bắt đầu với Sonnet, chỉ đổi khi eval cho thấy cần) nằm ở [Claude Model Family](claude-model-family.md); bài 2.6 nhắc lại quy trình này. Kích thước window theo model tra bằng Models API (`max_input_tokens`), không hard-code.

## Important terminology

| Term | Giải thích |
|---|---|
| Context budget | Ngân sách token cho một request: giới hạn của model, hoặc giới hạn nhóm tự đặt để kiểm soát chi phí |
| Pruning | Tua lại hội thoại, bỏ phần phía sau một điểm |
| Compaction | Tóm tắt lịch sử để giảm token, giữ thông tin chính |
| Clearing | Bắt đầu context rỗng |
| Subagent handoff | Giao tác vụ con cho agent có context riêng, chỉ nhận lại kết quả |
| Context editing | Tính năng API xoá tool result (hoặc thinking block) cũ trước khi model đọc |
| Summarizer prompt | Prompt dùng để tóm tắt lịch sử khi tự làm compaction |
| Stable prefix | Phần đầu request không đổi giữa các lượt, là thứ prompt caching dùng lại được |
| Exit condition | Điều kiện để subagent biết khi nào xong việc |

## Example

```ts
// Cổng chặn ngân sách trước mỗi lượt (minh họa, chưa chạy thật)
const BUDGET = 40_000; // ngân sách nhóm tự đặt, không phải giới hạn model

const { input_tokens } = await client.messages.countTokens({ model, system, tools, messages });

if (input_tokens > BUDGET * 0.8) {
  // Chủ động compact trước khi chạm trần, thay vì đợi chất lượng tụt
  messages = await compactHistory(messages, {
    instructions:
      "Giữ lại: mọi ID đã xử lý xong và kết quả; việc đang dở và bước tiếp theo; " +
      "mọi quyết định đã chốt; mọi lỗi đã gặp và cách xử lý. Bỏ tool output gốc đã phân tích xong.",
  });
}
```

`compactHistory` là hàm tự định nghĩa (một request riêng gọi Claude với summarizer prompt). Với server-side compaction thì API tự làm bước này, xem Compaction trong [Sources](#sources).

## When to use / when not to use

- **Dùng:** agent nhiều lượt, tool output lớn hoặc không đoán trước kích thước, phiên dài.
- **Không dùng:** prompt một lượt, hoặc workflow ngắn **đã đo** và còn xa giới hạn. Mỗi chiến lược đều thêm chi phí triển khai; đo token thực tế trước khi thêm độ phức tạp.
- **Thiết kế sớm:** nếu cần subagent handoff, hãy đưa vào từ giai đoạn kiến trúc, đừng vá sau khi production đã hỏng.

## Trade-offs and limitations

- Nén hoặc cắt càng mạnh thì càng rẻ và nhanh, nhưng càng dễ mất tính liên tục.
- Compaction chỉ tốt bằng summarizer prompt.
- Subagent làm mất khả năng quan sát các bước trung gian; nên yêu cầu subagent trả kèm bằng chứng (đường dẫn file, dòng log).
- Pruning và context editing có thể xoá đúng phần history mà một **exclusion condition** trong tool description dựa vào (xem [Tool Use and Schema Design](tool-use-and-schema-design.md)).
- Không được tóm tắt hoặc xoá tay thinking block để tiết kiệm context (xem [Extended Thinking](extended-thinking.md)).

## Common misconceptions

- "Context 1M thì khỏi lo." Sai. Mỗi token vẫn tốn tiền và tăng độ trễ, ngân sách nhóm vẫn có thể bị vượt, và chỉ dẫn quan trọng vẫn có thể chìm giữa tool output.
- "API tự cắt tin nhắn cũ khi đầy." Sai. Request quá lớn bị từ chối.
- "Chọn sai tool thì chắc do schema." Có thể, nhưng nếu chất lượng tụt sau **một số lượt cố định**, kiểm tra context window **trước**.
- "Compaction luôn an toàn." Sai. Summarizer prompt chung chung làm mất trạng thái quan trọng.
- "Context editing cũng là compaction." Sai. Context editing xoá, compaction tóm tắt.
- "Đặt `cache_control` ở tin nhắn mới nhất là được." Sai nếu nội dung đó đổi mỗi lượt: prefix khác, cache miss. Đặt breakpoint ở phần ổn định.

## Related concepts

- [Tokens and Context Window](tokens-and-context-window.md): ngân sách token, hành vi ở biên window, stop reason `model_context_window_exceeded`.
- [Tool Use and Schema Design](tool-use-and-schema-design.md): tool result là nguồn phình context chính; chi phí context của tool definition.
- [Extended Thinking](extended-thinking.md): thinking block không được xoá tay.
- Wiki: [2.6 Context Engineering](https://github.com/dev-nguyenhoanganh/ai-learning-lab/wiki/2.6-Context-Engineering) (có postmortem agent hoá đơn và bài tự kiểm tra kèm đáp án; RAG chỉ được nhắc ngắn ở đó).
- Exam skill liên quan: D6.1 Context Management for Long-Running Sessions (compaction, cắt tool output, subagent isolation, tiêu chí mở session mới) và D5.3 Cost Diagnosis and Optimization (prompt caching, token budget), theo [exam-blueprint.md](../../certification/claude-developer-foundations/exam-blueprint.md). Note này là lý thuyết, chưa phải evidence hoàn thành objective.

## Sources

- Bài "Context Engineering" (Model selection and keeping multi-turn sessions in budget), Module 2: Production-Grade Prompting, Agents & Tool Use (khóa Developer, Anthropic); issue #63. Note này diễn giải lại, không phải bản dịch nguyên văn.
- Chi tiết API lấy từ bản tóm tắt tài liệu Claude API trong skill `claude-api` (cache 2026-11-03): `cache_control` ephemeral và tối đa 4 breakpoint, thứ tự prefix `tools` → `system` → `messages`, `count_tokens`, server-side compaction (beta `compact-2026-01-12`, trigger mặc định 150K, phải giữ block `compaction`), context editing (beta `context-management-2025-06-27`, `clear_tool_uses_20250919`), stop reason `model_context_window_exceeded` (model 4.5+).
- Đối chiếu nguyên văn (2026-12-04): trang Context editing có `context-management-2025-06-27`, `clear_tool_uses_20250919`, `compact_20260112`; trang Handling stop reasons (https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons) có `model_context_window_exceeded`. Trang Prompt caching có: prefix gồm "tools, system, and messages (in that order)", "up to 4 cache breakpoints", `cache_read_input_tokens`; trang Token counting có `count_tokens`. **UNVERIFIED:** beta header `compact-2026-01-12` và ngưỡng mặc định 150K (trang Compaction render bằng JavaScript, không đọc được nội dung).
- Trang docs tương ứng (đã kiểm tra trang tồn tại, HTTP 200):
  - https://platform.claude.com/docs/en/build-with-claude/prompt-caching
  - https://platform.claude.com/docs/en/build-with-claude/token-counting
  - https://platform.claude.com/docs/en/build-with-claude/compaction
  - https://platform.claude.com/docs/en/build-with-claude/context-editing
- `/rewind` của Claude Code: https://code.claude.com/docs/en/checkpointing
- Accessed: 2026-12-04
