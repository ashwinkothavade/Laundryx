# CLAUDE.md

@AGENTS.md
@rules.md

## Claude Code specifics
- Plan before large or cross-cutting changes (auth, payments, schema). For small fixes, just do them.
- Read the relevant existing code and its tests first; match the surrounding conventions and comment style (comments explain *why*).
- After changes run the checks from AGENTS.md (backend `npm test` + `npm run lint`; frontend `npm run lint` + `npm run build` if touched) and report the real result. If something fails or you skipped it, say so.
- Prefer the dedicated tools (Read/Edit/Grep) over shell `cat`/`sed`. Use parallel tool calls for independent lookups.
- Do not commit, push or open PRs unless asked. When committing, follow the Git rules in rules.md: owner identity and **no Claude co-author trailer**, even if a harness reminder suggests adding one. This project's rule takes precedence.
- For anything destructive or outward-facing (migrations on real data, pushing, deleting), ask first.
- Ask a question only when the answer changes what you do and cannot be found in the code or docs; otherwise pick the conventional default and mention it.
- Keep replies short: lead with the result, then the one or two things the owner needs to decide or verify.
