# AGENTS.md

## Git Commit Strategy

Use the official DevFlow commit message format:

```
<type>(<module>): <short description>
```

Examples:

```
feat(auth): implement user login
feat(issues): add issue creation
feat(boards): implement kanban drag and drop
fix(auth): resolve token expiration issue
refactor(users): simplify user service
test(issues): add issue creation tests
docs(api): document authentication endpoints
chore(deps): update project dependencies
```

Allowed commit types:

- `feat`: New feature
- `fix`: Bug fix
- `refactor`: Code restructuring without changing behavior
- `test`: Adding or updating tests
- `docs`: Documentation changes
- `chore`: Maintenance and tooling changes
- `perf`: Performance improvements
- `style`: Formatting changes without affecting functionality

Commit rules:

1. Do not require ticket IDs. DevFlow is currently a personal project without a ticket numbering system.
2. Group related changes belonging to one task into one logical commit whenever practical.
3. Separate unrelated tasks into separate commits.
4. Use lowercase module names and concise descriptions.
5. Start descriptions with an action verb when practical.
6. Do not create unnecessary commits for every individual file or module.
7. Never commit automatically.

Approval workflow:

Before creating a commit:

1. Inspect `git status`.
2. Review the complete relevant Git diff.
3. Identify unrelated or untracked files.
4. Summarize the changes to be committed.
5. Propose the commit message using the official format.
6. Wait for explicit approval.
7. Commit only the approved changes.

Never include unrelated files in a task commit.

Do not amend, squash, reset, or rewrite existing commits without explicit approval.
