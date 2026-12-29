# Local Tickets development

- Read [ARCHITECTURE.md](ARCHITECTURE.md) before changing CLI structure,
  command registration, or shared extensions.
- Follow [CODE_QUALITY.md](CODE_QUALITY.md) when adding or changing code.
- For backlog and ticket work, follow [work/AGENTS.md](work/AGENTS.md).
- See [README.md](README.md) for development and verification commands.

## Repository backlog

Build with `npm run build` before using `./work/lt`. This checkout is its
own embedded installation. Use `./work/lt init --embedded .` to restore
missing generated files. This checkout archives completed and cancelled
tickets under `work/archive/tickets/<project-id>/` and preserves closed
projects in `work/projects/`. Keep both as historical examples.

Use `--project setup`, `--project tickets` or `--project projects` when
adding work. Priorities are 0 (urgent), 1 (high), 2 (normal) and 3 (low).
Use `./work/lt edit-title ticket ID "New title"` or
`./work/lt edit-title project ID "New title"` to update the JSON title and
visible Markdown heading together.
