# Tool Use and Schema Design

## Short definition

**Tool use** (gọi công cụ): bạn khai báo một danh sách tool bằng **schema** (`name`, `description`, `input_schema`). Claude đọc schema, quyết định có cần tool không và gọi tool nào, rồi trả về một block `tool_use` gồm tên tool và input. **Code của bạn** chạy tool và gửi kết quả lại bằng block `tool_result`.

Claude không bao giờ tự chạy tool (client tool). Việc chọn đúng tool phụ thuộc gần như hoàn toàn vào nội dung schema.

## Problem it solves

Prompting chỉ điều khiển được **nội dung** Claude viết ra. Tool use cho Claude một tập **hành động** để chọn: tra dữ liệu, gọi API, ghi file. Lỗi thường gặp nằm ở hai chỗ:

- **Loop hỏng** (lỗi cấu trúc): thiếu `tool_result`, sai id, sai thứ tự turn → API trả lỗi validation. Sửa prompt không giải quyết được.
- **Schema mơ hồ** (lỗi hành vi): request vẫn hợp lệ nhưng Claude chọn sai tool, bịa tham số hoặc gọi lặp. Cách sửa là viết lại schema, nhất là `description`.

## How it works

### Tool-use loop

1. **Định nghĩa schema** cho mỗi tool.
2. **Gửi request** gồm `tools` và message của user.
3. Claude trả về block `tool_use` (`id`, `name`, `input`) với `stop_reason: "tool_use"`. Turn của assistant đã **kết thúc**, Claude không giữ kết nối để chờ.
4. **Code của bạn chạy tool.**
5. Gửi một **request mới** gồm toàn bộ history + `tool_result` có `tool_use_id` khớp với `id`.
6. Claude trả lời tiếp: gọi thêm tool hoặc kết thúc (`end_turn`).

Model **stateless** (không giữ trạng thái giữa các request). Mỗi request phải mang theo toàn bộ cuộc hội thoại.

### Bốn loại block

| Block | Ai tạo | Quy tắc |
|---|---|---|
| `text` | Claude | Có thể nằm cùng `tool_use` trong một turn. Khi đưa vào history, giữ nguyên **toàn bộ mảng `content`** |
| `tool_use` | Claude | Mọi `tool_use` phải có `tool_result` cùng id ở **user turn ngay sau** |
| `tool_result` | Code của bạn (role `user`) | `tool_use_id` khớp chính xác. Các block `tool_result` phải đứng **đầu** mảng content, text (nếu có) đặt sau. Tool lỗi thì đặt `is_error: true` kèm thông báo lỗi, **không** bỏ result đi |
| `thinking` | Claude (khi có thinking) | Gửi lại nguyên văn, kể cả `signature`. Xem [Extended Thinking](extended-thinking.md) |

**Parallel tool calls:** một assistant turn có thể chứa nhiều `tool_use`. Chạy các tool đồng thời, rồi gửi **tất cả** `tool_result` trong **một** user message. Tách ra nhiều message thì Claude dần ít gọi song song hơn (theo tài liệu tham chiếu trong skill `claude-api`).

### Schema anatomy

| Phần | Vai trò | Lời khuyên |
|---|---|---|
| `name` | Định danh | Cụ thể: `get_account_balance`, không phải `get_data` |
| `description` | Tín hiệu **chính** để chọn tool | 3–4 câu: làm gì, khi nào dùng, **khi nào không dùng**, trả về gì; có ví dụ input nếu format quan trọng |
| `input_schema` | JSON Schema cho tham số | `required` chỉ chứa trường thiếu thì lời gọi vô nghĩa. Còn lại để optional, có default trong code |

### Năm quyết định thiết kế

| Quyết định | Cách xử lý |
|---|---|
| Subtask dependency | Bước B cần output của A → gọi tuần tự qua nhiều turn. Các bước độc lập → song song. Ép tối đa một tool mỗi turn bằng `disable_parallel_tool_use: true` (đặt trong `tool_choice`) |
| Required fields | Đánh dấu required tất cả → Claude phải **bịa** giá trị |
| Optional fields | Cho Claude bỏ trống thông tin nó không có |
| Description length | Quá ngắn thì Claude đoán. Quá dài thì điều kiện kích hoạt bị chìm |
| Tham số trùng kiểu | Signature giống nhau → chỉ còn description để phân biệt → phải nêu rõ domain và trigger |

### Exclusion condition (điều kiện loại trừ)

Hai tool có description giống nhau ("use this to find information") hay bị chọn nhầm. Cách sửa: mỗi description thêm một câu nói khi nào **không** dùng tool đó, hoặc chỉ dùng khi một tool khác đã được gọi. Điều kiện dạng này dựa vào **conversation history**, nên nếu history bị cắt bớt thì logic hỏng mà không báo lỗi.

Nếu phải viết description ngày càng dài mới tách được hai tool, nên **gộp** chúng thành một tool có tham số kiểu `type`.

### MCP thay cho viết schema thủ công

**MCP (Model Context Protocol)** đưa phần định nghĩa và thực thi tool ra một **MCP server**. Client gọi `ListToolsRequest`, nhận danh sách tool rồi chuyển cho Claude. Loop và quy tắc ghép cặp block **không đổi**. Với Claude, tool từ MCP không khác gì tool tự viết.

- **Chi phí context:** định nghĩa tool chiếm token kể cả khi không dùng. Chỉ kết nối server đang cần.
- **MCP connector (API, beta):** dùng beta `mcp-client-2025-11-20`. Header mới hơn `mcp-client-2026-09-15` cho phép thêm `tools` để pin (cố định) danh sách tool của server. Request cần **cả** `mcp_servers` (`type: "url"`) **và** một entry `{"type": "mcp_toolset", "mcp_server_name": ...}` trong `tools`, thiếu một trong hai là lỗi validation.
- **Cấu hình toolset:** `default_config` áp cho mọi tool của server. `configs` override theo tên tool và được ưu tiên hơn. Mỗi tool có hai field:
  - `enabled` (mặc định `true`): đặt `default_config: {"enabled": false}` rồi bật từng tool trong `configs` để chạy chế độ allowlist.
  - `defer_loading` (mặc định `false`): không gửi description cho model ngay từ đầu. Dùng cùng **Tool search tool**.
- **Transport:** `stdio` cho server local (spawn subprocess). **Streamable HTTP** cho server remote. Transport chỉ dùng SSE cũ đã deprecated trong spec MCP. Connector của API **chỉ kết nối server public qua HTTP** (Streamable HTTP hoặc SSE), không kết nối trực tiếp server stdio local. Server stdio cần một client tự quản lý (SDK) hoặc Claude Code / Claude Desktop.

| Tình huống | Chọn |
|---|---|
| Đã có MCP server được bảo trì, có đủ operation cần dùng | MCP |
| Không có server, hoặc cần kiểm soát chất lượng description | Viết schema thủ công |
| Cần độ phủ rộng và độ chính xác | Cả hai: allowlist để thu hẹp tool, rồi tinh chỉnh description |

## Important terminology

| Term | Giải thích |
|---|---|
| Tool schema | Bản mô tả tool mà Claude đọc: `name`, `description`, `input_schema` |
| `stop_reason: "tool_use"` | Response dừng để chờ code của bạn chạy tool |
| `tool_use_id` | Id nối `tool_result` với `tool_use` tương ứng (giống `key` trong React list) |
| Parallel tool use | Nhiều `tool_use` trong một turn, cho các bước độc lập |
| `tool_choice` | `auto` (mặc định), `any`, `tool`, `none` |
| Exclusion condition | Câu trong description nói khi nào **không** dùng tool |
| MCP server / client | Server chứa tool; client lấy danh sách tool rồi đưa cho model |

## Example

```ts
// Khung manual loop (minh họa, chưa chạy thật)
const messages: Anthropic.MessageParam[] = [{ role: "user", content: input }];
while (true) {
  const res = await client.messages.create({ model: "claude-opus-5-5", max_tokens: 16000, tools, messages });
  messages.push({ role: "assistant", content: res.content }); // giữ nguyên mảng
  if (res.stop_reason !== "tool_use") break;

  const results = await Promise.all(
    res.content
      .filter((b): b is Anthropic.ToolUseBlock => b.type === "tool_use")
      .map(async (b) => {
        try {
          return { type: "tool_result" as const, tool_use_id: b.id, content: await runTool(b.name, b.input) };
        } catch (e) {
          return { type: "tool_result" as const, tool_use_id: b.id, content: String(e), is_error: true };
        }
      }),
  );
  messages.push({ role: "user", content: results }); // tất cả result trong MỘT message
}
```

Code thật nên kiểm tra thêm `stop_reason` `max_tokens` / `refusal` trước khi chạy tool. SDK cũng có **Tool Runner** (`client.beta.messages.toolRunner`) chạy vòng lặp này thay bạn.

## When to use / when not to use

- **Dùng tool use** khi Claude cần dữ liệu ngoài context, hoặc cần thực hiện hành động thông qua code của bạn.
- **Không cần tool** nếu chỉ muốn output JSON đúng format. Dùng structured outputs (`output_config.format`).
- **Gộp tool** khi hai tool chỉ khác nhau một chi tiết nhỏ.
- **Gọi tuần tự** khi có phụ thuộc. **Gọi song song** khi các bước độc lập.

## Trade-offs and limitations

- Thêm tool nào cũng làm tăng số lựa chọn Claude phải cân nhắc và tốn thêm token context.
- Exclusion condition cần history đầy đủ, nên xung đột với việc truncate context.
- Forced `tool_choice` (`any`, `tool`) trả **400** trên Claude Opus 5.5, Sonnet 5.5, Fable 5.1/5.2. Thay bằng `auto` + chỉ dẫn trong prompt + `strict: true`.
- MCP giúp bạn không phải tự viết schema, nhưng description do người khác viết có thể chưa đủ sắc cho bài toán của bạn.

## Common misconceptions

- "Claude chạy tool." Sai. Claude chỉ yêu cầu, code của bạn chạy.
- "Claude nhớ hội thoại." Sai. Model stateless, phải gửi lại toàn bộ history.
- "Tên khác nhau là đủ để phân biệt tool." Sai. Description có trọng số lớn hơn.
- "Đánh dấu required cho chắc." Sai. Claude sẽ phải bịa giá trị.
- "Tool lỗi thì bỏ result đi." Sai. Gửi `tool_result` với `is_error: true`.
- "MCP là một cơ chế tool khác." Sai. Cùng loop, chỉ khác ở ai viết schema.

## Related concepts

- [Extended Thinking](extended-thinking.md): carry-back thinking block trong tool loop.
- [Claude API Access Patterns](claude-api-access-patterns.md): streaming tool call.
- Lab thực hành: [labs/05-tool-use-and-schema-design](../../labs/05-tool-use-and-schema-design/README.md)
- Wiki: [2.4 Tool-use and Schema Design](https://github.com/dev-nguyenhoanganh/ai-learning-lab/wiki/2.4-Tool-use-and-Schema-Design).
- Exam skill liên quan (giả thuyết, chưa đối chiếu): các domain về tool use và MCP trong `certification/claude-developer-foundations/exam-blueprint.md`.

## Sources

- Bài "Tool Schemas Claude Selects Correctly: Definition, Loop, and Calling Patterns", Module 2 (khóa Developer, Anthropic); issue #61. Worked example trong bài là ví dụ minh họa, không phải số liệu production.
- Đối chiếu với bản tóm tắt tài liệu trong skill `claude-api` (cache 2026-11-03): `tool_choice`, `disable_parallel_tool_use`, `is_error`, gửi mọi `tool_result` trong một message (khuyến nghị của skill, chưa thấy nguyên văn trong docs), forced tool use trả 400 trên các model mới.
- https://platform.claude.com/docs/en/agents-and-tools/tool-use/overview
- https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls: `tool_result` phải theo ngay sau `tool_use`, và phải đứng đầu content array.
- https://platform.claude.com/docs/en/agents-and-tools/mcp-connector: `mcp_toolset`, `default_config`/`configs`, `enabled`, `defer_loading`, hai beta header, chỉ hỗ trợ server HTTP public.
- https://modelcontextprotocol.io/specification (transport stdio / Streamable HTTP)
- Accessed: 2026-12-01
