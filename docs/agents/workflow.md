# DevFlow agent workflow

1. Understand the request, inspect the relevant repository files, and clarify any essential missing requirements.
2. Present an implementation plan and wait for approval. A concise plan is sufficient for small changes. Use the [feature planning guide](../../.opencode/skills/feature-planning/SKILL.md) when more detail is needed.
3. Implement the approved scope in small, logical batches. Explain any needed dependency install and obtain approval before running it.
4. Run targeted verification, review the complete relevant diff, and report the results and any unfinished work. Record important progress and decisions in the [development status](../development/STATUS.md).

Use targeted reads, load only relevant skill references, and avoid unnecessary delegation or repetitive output. Report concrete checks and results without estimating token savings.

## Git and commits

Use `<type>(<module>): <short description>`, for example `fix(issues): preserve assignee when editing status`. Allowed types are `feat`, `fix`, `refactor`, `test`, `docs`, `chore`, `perf`, and `style`.

Use a lowercase module and a concise description that starts with an action verb where practical. Ticket IDs are optional. Group related changes into one logical commit where practical and keep unrelated tasks separate.

1. Inspect `git status` and review the complete relevant diff.
2. Identify unrelated and untracked changes and exclude unrelated files.
3. Summarize the intended commit and propose its message.
4. Wait for explicit approval, then commit only the approved changes.

Obtain explicit approval before pushing, amending, squashing, resetting, or otherwise rewriting existing commits.
