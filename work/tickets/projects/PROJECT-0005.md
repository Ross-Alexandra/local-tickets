<!-- local-tickets
{
  "id": "PROJECT-0005",
  "title": "Implement idempotent workspace initialization",
  "project": "projects",
  "status": "done",
  "priority": 1,
  "blockedBy": [
    "SETUP-0002",
    "PROJECT-0001",
    "PROJECT-0003",
    "PROJECT-0004"
  ],
  "createdAt": "2026-12-20T20:00:10Z"
}
-->

# Implement idempotent workspace initialization

Implement `init` so a consuming repository can adopt Local Tickets without
unwanted top-level files or destructive overwrites.

## Scope

- Create `.local-tickets`, the configured workspace, and `tickets/`.
- Generate a valid initial project configuration, with customization available
  through an initial project Markdown document and initialization options or
  prompts.
- Generate `work/lt`, `work/AGENTS.md`, and `work/README.md` from maintained
  templates. Use the `ticket` and `project` command paths and top-level
  workspace commands in the guides.
- Never create or modify a root `AGENTS.md`; print the optional discovery line.
- Refuse conflicting files unless the user explicitly approves replacement.
- Make repeated initialization safe and validate compatible existing files.
- Generate a launcher that passes an explicit project root and can delegate to
  an embedded checkout or a command on `PATH`.

## Acceptance criteria

- A new Git repository can be initialized into the RFC layout. A generated
  initial project includes a nonblank metadata title and a matching heading.
- Re-running `init` without changes is a no-op.
- Existing unrelated files and root instructions remain untouched.
- Workspace directories outside the root containment rules are rejected.
- Generated launchers work from outside the project root and report a useful
  error when their target CLI is unavailable.
- From outside the workspace, a generated launcher forwards a grouped command
  such as `ticket list --ready` with its options and the correct project root.
- Integration tests cover fresh, repeated, conflicting, and embedded installs.
