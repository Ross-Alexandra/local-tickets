# Local Tickets development

- Read [ARCHITECTURE.md](ARCHITECTURE.md) before changing CLI structure,
  command registration, or shared extensions.
- Follow [CODE_QUALITY.md](CODE_QUALITY.md) when adding or changing code.
- For backlog and ticket work, follow [work/AGENTS.md](work/AGENTS.md).
- See [README.md](README.md) for development and verification commands.

## Repository backlog

Build with `npm run build` before using `./work/lt`. This checkout is its
own embedded installation. Use `./work/lt init --embedded .` to restore
missing generated files. Keep both retention policies set to preserve.
Leave completed tickets and projects in place as historical examples.

Use `--project setup`, `--project tickets` or `--project projects` when
adding work. Priorities are 0 (urgent), 1 (high), 2 (normal) and 3 (low).
When renaming a ticket or project manually, update both the JSON title and
the visible Markdown heading. See [SETUP-0005](work/tickets/SETUP-0005.md).
