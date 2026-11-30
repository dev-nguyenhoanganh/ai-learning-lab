---
name: create-learning-lab
description: Plan and scaffold a small, focused, reproducible learning lab for an AI engineering concept.
---

# Create a Learning Lab

Before creating files:

1. Clarify the learning objective and prerequisites.
2. Propose the smallest experiment that can demonstrate the concept.
3. Identify the runtime, dependencies, and expected observable result.
4. Explain the proposed file structure.
5. Ask for approval before substantial implementation.

A new lab should normally include (start from `templates/lab/README.md`):
- `README.md` with objectives, the blueprint skill IDs it serves, prerequisites, setup, run, expected result, and exercises.
- `src/` for runnable code and tests, created only once there is code.
- `experiments/` for observation logs and failure cases (use `templates/experiment/README.md`).

Theory belongs in `knowledge-base/`; link to it from the lab README instead of keeping a separate copy. Existing labs that already have `theory/`, `examples/`, or `exercises/` folders keep them until they are actually developed.

Do not create empty filler files or install dependencies without a clear reason.
