# Study Plan

Kế hoạch ôn CCDV-F: thi ngày **2027-01-04**, blueprint **v1.1**, khoảng **20 giờ/tuần** trong 5 tuần.

- Thứ tự học đi theo dependency kỹ thuật: Messages API → prompt/context → tools/MCP → agents → eval/security.
- Thời lượng phân bổ đại khái theo tỷ trọng v1.1 (xem `exam-blueprint.md`).
- Mỗi tuần chia khoảng: 12 giờ lý thuyết và lab, 4 giờ đề luyện, 2 giờ review và cập nhật weak areas, 2 giờ dự phòng (tuần 4 và 5 rơi vào kỳ nghỉ lễ).
- Capstone `side-projects/shopassist-ai/` lớn dần qua từng tuần, theo khuyến nghị ở Section 6 của guide.

| Week | Topics | Learning objective | Status |
|---|---|---|---|
| W1 (2026-11-30 → 12-06) | Phase 1 setup; **D2.1** Messages API mechanics; **D2.4** streaming events, error classes; **D5.1** generation mechanics, thinking/effort | Gọi API đúng cách, giải thích được terminal event, stop reason và từng error class; lab đầu tiên chạy được và có test | Not started |
| W2 (12-07 → 12-13) | **D6.1–D6.4** context, prompt revision, structured output, grounding; **D5.2–D5.3** chọn tier, cache breakpoints, batch | Sửa prompt dựa trên eval; validate output; đặt cache layered và đo được bằng usage | Not started |
| W3 (12-14 → 12-20) | **D8.1–D8.3** tool design, MCP server (stdio + HTTP); **D1.1–D1.3** workflow vs agent, Agent SDK, hooks, chẩn đoán pattern | Capstone có tools/MCP và agent loop có gate deterministic | Not started |
| W4 (12-21 → 12-27) | **D4.1–D4.2** golden set, LLM-as-judge calibration, failure modes; **D7.1–D7.3**; **D3.1–D3.2**; **D2.2–D2.3** boundary, config/SDLC, Files API | Eval chạy trên golden set; guardrails; **mock exam 1** (70 câu / 120 phút) | Not started |
| W5 (12-28 → 2027-01-03) | Mock exam 2–3; chữa bài theo % đúng từng domain; ôn weak areas | Mọi kỹ năng ở trạng thái `Assessed`; weak areas đã đóng và có evidence | Not started |
