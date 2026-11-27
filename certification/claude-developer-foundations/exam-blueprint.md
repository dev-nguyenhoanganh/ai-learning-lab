# CCDV-F Exam Blueprint — v1.1

> **Official exam requirements.** Đây là nguồn chuẩn duy nhất cho phạm vi thi (xem "Certification Source of Truth" trong `CLAUDE.md` ở thư mục gốc).

## Nguồn

| Mục | Giá trị |
|---|---|
| Tài liệu | Claude Certified Developer – Foundations Exam Guide |
| Version | **1.1**, hiệu lực từ **2026-12-07** (Section 15 ghi v1.0 phát hành tháng 7/2026) |
| URL | https://cc.sj-cdn.net/instructor/6nizmqk8tpzpfjvt6qmmav7rh/public/1794946771/Claude_Certified_Developer_-_Foundations_Exam_Guide_Updated_Dec_7.pdf |
| Bản lưu local | `resources/Claude_Certified_Developer_-_Foundations_Exam_Guide_Updated_Dec_7.pdf` (không commit) |
| Truy cập | 2026-11-27 |
| Ngày thi của mình | 2027-01-04, nên áp dụng v1.1 |

Phần mô tả kỹ năng dưới đây là **tóm tắt bằng tiếng Việt**, không phải nguyên văn. Khi cần biết chính xác guide viết gì, mở PDF ở trang được ghi trong cột "Ref".

## Thông tin kỳ thi (Section 4)

| Mục | v1.1 |
|---|---|
| Số câu | 70 câu, trong đó 60 câu tính điểm và 10 câu không tính điểm (không biết câu nào) |
| Dạng câu | Trắc nghiệm theo tình huống; mỗi câu ghi rõ cần chọn mấy đáp án |
| Thời gian | 120 phút (khoảng 1,7 phút/câu) |
| Điểm đậu | 720 trên thang 100–1.000 |
| Báo kết quả | Đậu/rớt, điểm scaled, và % đúng theo từng domain |
| Thi lại | Chờ 14 / 30 / 90 ngày sau lần rớt thứ 1 / 2 / 3 (Section 10) |

## Tỷ trọng các domain (Section 5, trang 4)

| Domain | Tên | Tỷ trọng | Số câu tính điểm ước tính (×60) |
|---|---|---:|---:|
| D1 | Agents and Workflows | 17% | ~10 |
| D2 | Applications and Integration | 20% | ~12 |
| D3 | Claude Code | 8% | ~5 |
| D4 | Eval, Testing, and Debugging | 10% | ~6 |
| D5 | Model Selection and Optimization | 12% | ~7 |
| D6 | Prompt and Context Engineering | 15% | ~9 |
| D7 | Security and Safety | 8% | ~5 |
| D8 | Tools and MCP | 10% | ~6 |

Cột "số câu ước tính" là phép nhân của mình, không phải số liệu chính thức.

## Tiến độ theo kỹ năng

**Status:** `Not started` → `Learning` → `Practiced` (đã có lab hoặc thực hành) → `Assessed` (đã làm đề luyện và review).

Theo luật 5–6, một kỹ năng chỉ được đánh dấu `Practiced` hoặc `Assessed` khi cột **Evidence** có link tới lab, kết quả test hoặc đề luyện. Chỉ đọc tài liệu thì chưa đủ.

### D1 — Agents and Workflows (17%)

| ID | Skill | Tóm tắt | Ref | Status | Evidence |
|---|---|---|---|---|---|
| D1.1 | Architecture and Runtime Selection | Chọn workflow hay agent dựa trên yêu cầu nghiệp vụ, mức chịu lỗi và yêu cầu audit; chia orchestrator/subagent; chọn harness tự host hay runtime managed có sandbox | p.4 | Not started | |
| D1.2 | Agent SDK Construction and Hooks | Viết và sửa agent definition của Claude Agent SDK, custom loop/harness, cấu hình hook để hành động bắt buộc chạy deterministic thay vì để model tự quyết | p.4 | Not started | |
| D1.3 | Agent Pattern Diagnosis | Từ trace hoặc mô tả, tìm pattern bị thiếu hoặc dùng sai (kết thúc tool loop, subagent isolation, memory, quản lý context window) và chọn pattern sửa đúng | p.5 | Not started | |

### D2 — Applications and Integration (20%)

| ID | Skill | Tóm tắt | Ref | Status | Evidence |
|---|---|---|---|---|---|
| D2.1 | Messages API Mechanics | Cấu trúc message, tool use, streaming, vision, thinking, prompt caching, structured output, stop reasons; chọn realtime hay batch | p.5 | Not started | |
| D2.2 | Application Boundary and Surface Behavior | Claude hiểu instruction thế nào trên từng surface, nội dung nào đi qua ranh giới ứng dụng, quyết định schema và session có đáp ứng yêu cầu không | p.5 | Not started | |
| D2.3 | Configuration and SDLC Integration | Xác định cấu hình đúng từ CLAUDE.md, settings.json, pin version model, version hóa prompt, plugin dependencies, CI; đánh giá tác động của thay đổi lên từng môi trường | p.5 | Not started | |
| D2.4 | Integration Resilience | Tìm lỗi trong code tích hợp: xử lý sai streaming event và terminal event, retry/fallback không phân biệt error class (rate limit, overloaded, invalid request, timeout), ingest nhiều định dạng qua Files API | p.5 | Not started | |

### D3 — Claude Code (8%)

| ID | Skill | Tóm tắt | Ref | Status | Evidence |
|---|---|---|---|---|---|
| D3.1 | Claude Code Operation | Dùng Claude Code trên CLI/desktop/IDE/web/mobile: session, thứ bậc và độ ưu tiên CLAUDE.md, settings.json, permission modes, headless/streaming, lệnh built-in | p.5 | Not started | |
| D3.2 | Claude Code Customization and Extension | Chọn cơ chế mở rộng phù hợp (Skill, plugin, Rules file, hook, subagent, slash command) cho workflow lặp lại; viết và đóng gói để phân phối | p.6 | Not started | |

### D4 — Eval, Testing, and Debugging (10%)

| ID | Skill | Tóm tắt | Ref | Status | Evidence |
|---|---|---|---|---|---|
| D4.1 | Evaluation Design | Xây eval đo đúng mục tiêu chất lượng: LLM-as-judge được hiệu chỉnh với dữ liệu người gán nhãn, golden set, regression test, behavioral check, chọn metric có thể bảo vệ được | p.6 | Not started | |
| D4.2 | Failure-Mode Diagnosis | Từ trace, xác định failure mode (hallucination, refusal, under-acting, context loss, format drift, output không nhất quán), lỗi nằm ở integration hay model output, chọn cách sửa nguyên nhân | p.6 | Not started | |

### D5 — Model Selection and Optimization (12%)

| ID | Skill | Tóm tắt | Ref | Status | Evidence |
|---|---|---|---|---|---|
| D5.1 | Generation Mechanics and Model Options | Token, context window, sampling, non-determinism, adaptive thinking, effort levels: dự đoán, giải thích và kiểm soát hành vi | p.6 | Not started | |
| D5.2 | Model Tier Selection and Release Planning | Cân quality, latency, cost theo ràng buộc; giải thích được lựa chọn; chuẩn bị cho thay đổi hành vi khi đổi model release bằng regression eval | p.6 | Not started | |
| D5.3 | Cost Diagnosis and Optimization | Đọc dữ liệu usage để tìm nguồn tốn chi phí chính; chọn prompt caching (breakpoint single/layered/rolling, vị trí checkpoint), batch, hay token budget; ước lượng tác động | p.6 | Not started | |

### D6 — Prompt and Context Engineering (15%)

| ID | Skill | Tóm tắt | Ref | Status | Evidence |
|---|---|---|---|---|---|
| D6.1 | Context Management for Long-Running Sessions | Xử lý context phình hoặc drift: compaction, cắt tool output, subagent isolation, tiêu chí mở session mới | p.7 | Not started | |
| D6.2 | Prompt Revision | Sửa prompt để đóng khoảng cách mà regression eval phát hiện: độ rõ, đặt ở system hay user, zero/single/multi-shot, ràng buộc output, làm sạch input; giữ cho lỗi không quay lại | p.7 | Not started | |
| D6.3 | Structured Output and Defensive Parsing | Structured output với validate schema nghiêm ngặt, validate response, parse phòng thủ khi model trả free text | p.7 | Not started | |
| D6.4 | Grounding and Source Citation | Trả lời dựa trên tài liệu được cung cấp, có trích nguồn, trả "not found" khi không có; chọn đưa toàn bộ tài liệu vào context hay chỉ retrieve đoạn liên quan (dựa trên kích thước, chi phí, độ mới) | p.7 | Not started | |

### D7 — Security and Safety (8%)

| ID | Skill | Tóm tắt | Ref | Status | Evidence |
|---|---|---|---|---|---|
| D7.1 | Prompt Injection and Jailbreak Defense | Phân tích rủi ro injection/jailbreak của agent xử lý nội dung không tin cậy; giảm thiểu nhiều lớp mà không làm hỏng chức năng | p.7 | Not started | |
| D7.2 | Deterministic Guardrails and Least Privilege | Guardrail nhiều lớp, least privilege, dùng hooks để hành động phá hoại không thể chạy kể cả khi bị tấn công | p.7 | Not started | |
| D7.3 | API Key and Credential Handling | Proxy phía server thay vì nhúng key ở client, workspace-scoped key so với admin key, tách môi trường, rotation, giám sát truy cập | p.7 | Not started | |

### D8 — Tools and MCP (10%)

| ID | Skill | Tóm tắt | Ref | Status | Evidence |
|---|---|---|---|---|---|
| D8.1 | Tool Design and Response Shaping | Schema, description khiến model gọi đúng, response tối giản và có thể hành động được, xử lý lỗi, chọn phía thực thi, approval pattern, tổ chức bộ tool cho hiệu năng | p.8 | Not started | |
| D8.2 | MCP Server Development and Integration | Xây, deploy, tích hợp MCP server (resources, tools, prompts), chọn transport stdio hay HTTP, authentication | p.8 | Not started | |
| D8.3 | Capability Mechanism Selection | Chọn built-in tool, custom tool, Skill hay MCP server dựa trên nơi capability cần nằm, ai bảo trì, Claude phát hiện và gọi nó thế nào | p.8 | Not started | |

## Khuyến nghị ôn tập chính thức (Section 6, trang 8)

Tóm tắt các khuyến nghị của guide:

- Tự đánh giá theo từng objective ở Section 5 (chính là file này).
- Đọc tài liệu chính thức về Claude Developer Platform (Messages API, Agent SDK, Managed Agents), Claude Code (Skills, plugins, Rules, hooks, subagents), MCP, và **khác biệt giữa API first-party và deployment qua cloud platform**.
- **Xây và ship ít nhất một agent/workflow có dùng tool**, gồm: custom tools hoặc MCP server, structured outputs, prompt caching, eval trên golden set, guardrail deterministic. Trong repo này đó là capstone `side-projects/shopassist-ai/`.
- Luyện các năng lực: chọn workflow hay agent, đọc và viết Messages API, chẩn đoán lỗi từ trace, hiệu chỉnh LLM-as-judge, đặt cache breakpoint, sửa prompt đang lỗi, grounding, chọn cơ chế capability.
- Làm 3 câu mẫu ở Section 7 (trang 9–11).

## Lịch sử thay đổi file này

| Ngày | Thay đổi |
|---|---|
| 2026-11-27 | Tạo file từ Exam Guide v1.1 |
