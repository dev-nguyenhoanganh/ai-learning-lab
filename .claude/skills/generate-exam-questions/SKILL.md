---
name: generate-exam-questions
description: Generate scenario-based practice questions grounded in the supplied certification syllabus and study sources.
---

# Generate Exam Questions

1. Identify the supplied syllabus section or source material.
2. Create scenario-based questions at an appropriate difficulty.
3. Do not claim questions are official or predict the actual exam.
4. Unless asked for a study guide, show questions without answers first.
5. After the learner responds, explain the correct answer and each distractor.
6. Identify the underlying concept and any knowledge gap.
7. Label unsupported exam relevance as a hypothesis, not a fact.

## CCDV-F conventions

- Base questions on skills in `certification/claude-developer-foundations/exam-blueprint.md` and tag each question with its skill ID (for example D5.3).
- Match the v1.1 item style: a realistic scenario, plausible distractors, and an explicit "Select N" for every item. A full mock exam is 70 items in 120 minutes, weighted by domain.
- Do not reuse the Exam Guide's Section 7 sample items as new questions.
- Save each set to `certification/claude-developer-foundations/practice-exams/YYYY-MM-DD-<topic>.md`, following that folder's README.
- After review, add misses to `weak-areas.md` and update the Evidence column in `exam-blueprint.md` only for skills actually assessed.
