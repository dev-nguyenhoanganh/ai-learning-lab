# 05 — Tool Use and Schema Design

Dùng request thật để kiểm chứng các claim trong note [Tool Use and Schema Design](../../knowledge-base/fundamentals/tool-use-and-schema-design.md) (bài 2.4 của Module 2): tool-use loop thực sự gồm những request nào, API bắt lỗi ghép cặp block ra sao, và nội dung schema thay đổi hành vi chọn tool của Claude tới mức nào.

> "2.4" là số bài trong course (Module 2, bài 4), **không phải** blueprint D2.4. Trong Exam Guide v1.1, D2.4 là *Integration Resilience*.

## Exam skills (blueprint IDs)

Xem [exam-blueprint.md](../../certification/claude-developer-foundations/exam-blueprint.md) (Exam Guide v1.1).

| ID | Lab này phục vụ thế nào |
|---|---|
| **D8.1** Tool Design and Response Shaping | Chính: description và exclusion condition, required hay optional, trả lỗi tool bằng `is_error` (E1, E3) |
| **D2.1** Messages API Mechanics | Chính: block `tool_use` / `tool_result`, `stop_reason: "tool_use"`, quy tắc ghép cặp (E1, E2) |
| D1.3 Agent Pattern Diagnosis | Phụ: điều kiện kết thúc loop (`nextAction`, `MAX_TURNS`), đọc history để tìm lỗi (E1, E2) |

Hoàn thành lab chưa có nghĩa là đã xong domain. Bằng chứng là log trong `experiments/` cùng phần trả lời Exercises.

## Learning objectives

Sau lab, bạn tự chứng minh được (hoặc bác bỏ) bằng dữ liệu:

1. Claude không chạy tool. Mỗi vòng loop là một **request mới** mang toàn bộ history, nên `input_tokens` tăng theo từng turn.
2. Các bước độc lập được gọi **song song** trong một turn. Bước cần output của bước trước thì phải chờ sang turn sau.
3. Lỗi ghép cặp block (thiếu `tool_result`, sai id, text đứng trước `tool_result`) bị API chặn bằng **400**. Đây là lỗi cấu trúc, sửa prompt không hết được.
4. Description mơ hồ làm Claude chọn nhầm tool. Thêm domain và **exclusion condition** thay đổi tỷ lệ chọn đúng một cách đo được.
5. Khi user chưa đưa thông tin mà field đó lại `required`, Claude có thể bịa giá trị hoặc hỏi lại. Lab đo xem thực tế nó làm cách nào.

## Prerequisites

- Đã đọc note [tool-use-and-schema-design.md](../../knowledge-base/fundamentals/tool-use-and-schema-design.md).
- Đã làm [lab 01](../01-llm-fundamentals/), hoặc ít nhất hiểu `stop_reason`, `usage`, và chuyện model stateless.
- Node.js ≥ 22.18, để chạy `.ts` trực tiếp nhờ *type stripping* mà không cần build.
- Một Anthropic API key. Chỉ E1–E3 cần key, `npm test` thì không.

## Hypothesis or question

> Ghi dự đoán **trước khi chạy** vào file experiment tương ứng. Phần học chính là so sánh dự đoán với kết quả.

- E1 (a): loop chạy bao nhiêu turn? Turn 1 có mấy `tool_use`? Claude có gọi `get_shipping_eta` cho A1002 (đang `processing`, chưa có mã vận đơn) không? Câu trả lời cuối nói gì về A9999?
- E1 (b): với `disable_parallel_tool_use: true`, số turn và tổng `input_tokens` thay đổi thế nào so với (a)?
- E2: trong 5 case sai, case nào API trả 400? Case `parallel-split-messages` (tách hai `tool_result` thành hai user message liên tiếp) có bị 400 không?
- E3 phần 1: với description mơ hồ, tỷ lệ chọn đúng là bao nhiêu? Thấp hơn bản cụ thể bao nhiêu?
- E3 phần 2: với `order_id` là required, Claude bịa một mã đơn, hỏi lại user, hay gọi tool với chuỗi rỗng? Bản optional có khác không?

## Theory

Toàn bộ lý thuyết nằm trong `knowledge-base/`, lab này không chép lại:

- [tool-use-and-schema-design.md](../../knowledge-base/fundamentals/tool-use-and-schema-design.md): tool-use loop, bốn loại block, schema anatomy, exclusion condition, MCP.
- [extended-thinking.md](../../knowledge-base/fundamentals/extended-thinking.md): vì sao lab này tắt thinking (xem dưới).

Hai điểm riêng của lab, lấy từ tài liệu SDK (`claude-api` skill):

- **Haiku 5.5 bật adaptive thinking mặc định.** Lab tắt thinking (giống lab 01) để history chỉ có `text`, `tool_use`, `tool_result`. Nếu bật thinking, mỗi assistant turn có thêm block `thinking` phải gửi lại nguyên văn. Phần đó thuộc [lab 04](../04-extended-thinking/).
- **Lab dùng `tool_choice: auto`.** Forced tool choice (`any` / `tool`) trả 400 trên Opus 5.5, Sonnet 5.5 và Fable 5.1/5.2. `disable_parallel_tool_use: true` vẫn dùng được với `auto`, nghĩa là mỗi turn có tối đa một tool call.

## Implementation plan

```text
src/
├── client.ts               # chép từ lab 01: MODEL từ env, tắt thinking cho Haiku 5.5, báo lỗi credential dễ hiểu
├── tools.ts                # schema + implementation giả (dữ liệu trong bộ nhớ), 2 bản description cho E3
├── loop.ts                 # hàm thuần: nextAction, toolUseBlocks, runToolCalls, checkPairing, describeMessages
├── histories.ts            # 2 history đối chứng + 5 history sai cấu trúc, dùng chung cho E2 và test
├── loop.test.ts            # test offline (node:test)
├── e1-manual-loop.ts       # loop thủ công: parallel, phụ thuộc giữa tool, is_error; so với disable_parallel_tool_use
├── e2-broken-loop.ts       # gửi 7 history lên API, so kết quả với checkPairing()
└── e3-schema-selection.ts  # description mơ hồ vs cụ thể; order_id required vs optional
experiments/                # tạo log khi chạy thật (theo templates/experiment/README.md)
```

Các quyết định thiết kế:

- **Model mặc định là `claude-haiku-5-5`.** Lab đo cơ chế của API và tác động của schema, không đo chất lượng câu trả lời, nên dùng model rẻ nhất. Đổi model bằng `$env:MODEL`. Kết quả E3 gắn với model đã chạy.
- **Viết manual loop, chưa dùng Tool Runner.** Mục đích là nhìn thấy từng block. SDK có `client.beta.messages.toolRunner` chạy vòng lặp này thay bạn (Exercise 4).
- **Tool lỗi được ném ra thành exception**, rồi `runToolCalls` đổi thành `tool_result` có `is_error: true`. Như vậy loop không bao giờ bỏ sót một `tool_use` nào.
- **`nextAction` chỉ chạy tool khi `stop_reason === "tool_use"`.** Với `max_tokens`, block `tool_use` cuối có thể bị cắt cụt, nên không được chạy tool với input dở dang.
- **`MAX_TURNS = 8`.** Loop thật luôn cần giới hạn, để model gọi tool lặp mãi không biến thành vòng lặp vô hạn.
- **Tên tool ở E3 phần 1 cố ý mơ hồ** (`search` / `lookup`, cùng tham số `query`), để chỉ còn description phân biệt được hai tool. Ở E3 phần 2 description giữ nguyên, chỉ đổi `required`.
- **Không dùng `strict: true`.** Strict mode có quy tắc riêng cho schema (`additionalProperties: false`, `required`), dễ làm lẫn biến số ở E3. Để thành Exercise 5.
- **Chép `client.ts` từ lab 01** thay vì import chéo, để mỗi lab tự chạy được độc lập.

## Setup

```powershell
cd labs/05-tool-use-and-schema-design
npm install
```

Đặt API key cho phiên terminal hiện tại. Không ghi key vào file nào trong repo.

```powershell
$env:ANTHROPIC_API_KEY = "<your key>"
```

Tùy chọn: `$env:MODEL = "claude-sonnet-5-5"` để so sánh hành vi chọn tool giữa các model, và `$env:REPEAT = "5"` để E3 chạy mỗi prompt nhiều lần hơn.

## Run

```powershell
npm test      # offline, không tốn tiền
npm run e1    # 2 biến thể, mỗi biến thể khoảng 3–6 request
npm run e2    # 7 request (2 hợp lệ, 5 cố ý sai)
npm run e3    # 6 prompt × 2 bản × REPEAT, cộng 2 × (REPEAT + 1) request; mặc định 30 request
```

Chi phí ước tính: Haiku 5.5 tính $0.10 / $0.50 cho mỗi MTok input / output (bảng giá cache ngày 2026-11-03 trong SDK skill). Mỗi request chỉ vài trăm tới vài nghìn token, nên cả lab dưới $0.02. Số chính xác hãy lấy từ `usage` mà script in ra.

**Open question:** request bị 400 ở E2 có bị tính tiền không? Tài liệu mình đã đọc chưa nói rõ. Hãy đối chiếu trang Usage trên Console sau khi chạy.

## Expected result

Dưới đây là kỳ vọng **theo tài liệu**, chưa được kiểm chứng trên máy này:

| Thí nghiệm | Kỳ vọng |
|---|---|
| E1 (a) | Turn 1: `stop_reason: tool_use`, 3 lệnh `get_order_status` song song. A9999 trả về `is_error`. Turn 2: `get_shipping_eta("VN123456")`, chỉ cho A1001. Turn 3: `end_turn`. `input_tokens` tăng ở mỗi turn |
| E1 (b) | Mỗi turn tối đa 1 tool call, nên cần nhiều turn hơn (khoảng 5) và tổng `input_tokens` lớn hơn (a) |
| E2 | `ok-single`, `ok-parallel`: 200. `missing-result`, `wrong-id`, `text-before-result`, `parallel-one-missing`: 400, và `checkPairing()` cũng báo lỗi. `parallel-split-messages`: **Open question** |
| E3 phần 1 | Bản `vague`: tỷ lệ đúng thấp, gần mức đoán ngẫu nhiên giữa hai tool. Bản `specific`: gần như đúng hết. "Cảm ơn shop nhé!" không gọi tool ở cả hai bản |
| E3 phần 2 | **Open question.** Note dự đoán bản required dễ bịa `order_id` hơn. Hãy ghi lại hành vi thật |

## Observations

TBD: ghi vào `experiments/e1-manual-loop.md`, `e2-broken-loop.md`, `e3-schema-selection.md` sau khi chạy.

## Failure cases and limitations

- **Output không deterministic.** E3 chỉ chạy vài lần mỗi prompt, nên tỷ lệ chọn đúng chỉ là tín hiệu, chưa phải số liệu thống kê. Tăng `REPEAT` nếu kết quả không rõ ràng.
- **Kết quả gắn với model.** Model mạnh hơn có thể đoán đúng ngay cả với description mơ hồ, chẳng hạn dựa vào nội dung prompt. Hãy ghi model vào log.
- **Tắt thinking có thể đổi hành vi gọi tool.** Tài liệu SDK ghi nhận khi tắt thinking (ở Opus 5), model đôi khi viết lời gọi tool vào **text** thay vì tạo block `tool_use`. Nếu E1 dừng ở `end_turn` mà text trông như một lời gọi tool, hãy ghi lại: đó là một failure mode chứ không phải lỗi của loop.
- **History ở E2 là tự dựng.** Các `tool_use` trong đó không do model sinh ra. Lab giả định API kiểm tra cấu trúc như nhau với history tự dựng và history thật.
- **`checkPairing()` không phải validator chính thức.** Nó chỉ mã hóa các quy tắc trong note. E2 cho thấy nó khớp với API tới đâu.

## What I learned

TBD: điền sau khi chạy và trả lời Exercises.

## Exercises

1. **Dự đoán trước, chạy sau.** Điền mục *Expected result* trong từng file experiment trước khi chạy. Sau khi chạy, đánh dấu những chỗ đoán sai và giải thích vì sao.
2. **Code review.** Một đồng nghiệp viết loop như sau:

   ```ts
   for (const call of toolUseBlocks(res.content)) {
     const out = await runTool(call.name, call.input);
     messages.push({ role: "user", content: [{ type: "tool_result", tool_use_id: call.id, content: out }] });
   }
   ```

   Chỉ ra ít nhất 3 vấn đề (gợi ý: thiếu assistant turn trong history, `runTool` ném lỗi thì sao, tách result thành nhiều message ảnh hưởng gì tới parallel tool use).
3. **Thiết kế schema.** Thêm tool thứ ba `get_return_policy` vào `SPECIFIC_TOOLS`, rồi viết description sao cho câu "Tôi muốn trả đơn A1001" gọi `search` trước, sau đó mới gọi `get_return_policy`. Chạy lại E3 với một prompt mới để kiểm chứng.
4. **Tool Runner.** Viết lại E1 bằng `client.beta.messages.toolRunner` (xem `claude-api` skill, mục TypeScript tool-use). Những gì bạn mất quyền kiểm soát so với manual loop? Những gì bạn được làm sẵn?
5. **Strict mode (tùy chọn).** Bật `strict: true` cho `ORDER_ID_REQUIRED_TOOL` (cần `additionalProperties: false`) rồi chạy lại E3 phần 2. `strict` có ngăn Claude bịa `order_id` không? Vì sao không? (Gợi ý: strict bảo đảm input **đúng schema**, không bảo đảm input **đúng sự thật**.)
6. **Suy luận, không chạy.** Một agent có 40 tool từ 3 MCP server, và tỷ lệ chọn nhầm tool tăng dần. Đề xuất ít nhất 2 cách giảm lỗi, dựa trên note (allowlist, `defer_loading` với tool search, gộp tool).

## References

- [knowledge-base/fundamentals/tool-use-and-schema-design.md](../../knowledge-base/fundamentals/tool-use-and-schema-design.md)
- https://platform.claude.com/docs/en/agents-and-tools/tool-use/overview
- https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls
- Tài liệu bundled của `claude-api` skill (Claude Code 2.1.334): `typescript/claude-api/tool-use.md` › Manual Agentic Loop, Tool Choice; `shared/tool-use-concepts.md` › `disable_parallel_tool_use`, forced tool use; README › Common Pitfalls (tắt thinking, parallel tool use, `is_error`); bảng Thinking & Effort (hàng Claude Haiku 5.5). Accessed: 2026-12-02
- SDK: `@anthropic-ai/sdk` 1.16.0 (`Tool`, `ToolUseBlock`, `ToolResultBlockParam`, `ToolChoice`, `BadRequestError`)
