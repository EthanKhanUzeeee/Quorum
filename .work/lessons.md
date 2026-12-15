# Lessons
- [2026-12-15] [hub] [T001] Rule: pass `-c sandbox_mode=workspace-write` to `codex exec resume` in the codex-backend retry command | Why: resume does not inherit --sandbox and ran read-only | Status: new
- [2026-12-15] [hub] [T001] Rule: run pnpm install from the hub after Codex adds packages | Why: the Codex sandbox has no network | Status: new
- [2026-12-15] [hub] [T004] Rule: give Codex tickets an explicit read_allowed line | Why: it stopped to ask before reading existing files in a non-interactive run and stalled | Status: new
- [2026-12-15] [hub] [T008] Rule: end the backend check by loading the built app with node | Why: Vitest accepted a named import from a CommonJS package that Node rejects, so the server could not start while all tests passed | Status: new
