<!-- local-tickets
{
  "id": "SETUP-0003",
  "title": "Verify embedded checkout and installation portability",
  "project": "setup",
  "status": "done",
  "priority": 1,
  "blockedBy": [
    "TICKET-0005",
    "TICKET-0006",
    "PROJECT-0005"
  ],
  "createdAt": "2026-12-20T20:00:11Z"
}
-->

# Verify embedded checkout and installation portability

Exercise the complete workflow when the CLI is installed in or near another Git
repository, and decouple the stable launcher from that installation choice.

## Scope

- Test an embedded Git submodule checkout targeting its parent project.
- Test direct CLI use from a separate checkout with explicit and discovered
  roots.
- Test a `PATH`-available executable behind the generated launcher.
- Document formal submodule, raw nested clone, and external installation
  tradeoffs without automating parent Git mutations.
- Ensure ticket storage and formats do not depend on installation method.

## Acceptance criteria

- Nested Git metadata never causes commands to read or mutate the wrong project.
- The same consuming repository works after switching the launcher's underlying
  installation method.
- Formal submodule use and its `.gitmodules` consequence are documented.
- Raw nested checkouts include clear ignore and reproducibility guidance.
- Cross-installation integration tests cover read and mutation commands.
