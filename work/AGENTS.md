# Local Tickets workflow

Run these commands from the repository root.

1. Use `./work/lt ticket next` to select ready work. Read the full ticket
   and its acceptance criteria before starting.
2. Run `./work/lt ticket start ID` before implementation. Keep changes
   within scope and record new work separately.
3. Add or update tests and verify every acceptance criterion before
   running `./work/lt ticket done ID`.
4. Run `./work/lt validate` after changes.

Only completed dependencies unblock tickets. Use `./work/lt project list`
to check project status. Review completion criteria before closing projects.

Use `./work/lt edit-title ticket ID "New title"` or
`./work/lt edit-title project ID "New title"` to update the JSON title and
Markdown heading together.
