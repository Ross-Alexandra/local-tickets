# Release acceptance

Run `npm ci` and `npm run ci` from the checkout. The table follows
[RFC §20](rfc.md#20-acceptance-criteria) in order. Suite names refer to
[the compiled CLI tests](src/cli.test.ts) unless a separate test is linked.

The release acceptance suite runs the same launcher workflow in an empty
repository and a temporary copy of this backlog. It changes retention only
in those disposable workspaces. CI validates the checkout through its own
launcher after building the package.

| RFC criterion | Verification |
| --- | --- |
| 1. Initialization respects root files | Workspace initialization checks fresh Git roots, repeat runs, conflicts and restored files. |
| 2. Readable tickets | Ticket mutation commands check the heading, acceptance template and unchanged body. Inspect [an example](work/archive/tickets/setup/SETUP-0004.md). |
| 3. Readable project specifications | Project lifecycle commands check headings, completion criteria and closing summaries. Inspect [an example](work/projects/setup.md). |
| 4. Per-project identifiers | Release acceptance checks sequential, numeric and alphanumeric IDs. [Allocation tests](src/extensions/tickets/mutations.test.ts) cover collisions. |
| 5. Project selection | Ticket mutation commands check ambiguous, default and explicit selection. Release acceptance exercises the single project and configured default. |
| 6. Membership and cross-project dependencies | [Selection tests](src/extensions/tickets/selection.test.ts) reject unknown projects. Release acceptance verifies blocking across projects and the JSON edge direction. |
| 7. Project lifecycle | Project lifecycle commands check allowed transitions, closure guards and reopening. |
| 8. Deterministic next ticket | Read-only workspace commands check global and scoped selection, adjustments, timestamp ties and ID ties. |
| 9. Safe dependency edits | Ticket mutation commands check block, unblock and unchanged files on rejection. |
| 10. Missing dependencies and cycles | [Ticket graph tests](src/extensions/tickets/graph.test.ts) verify diagnostics. Ticket mutation commands reject invalid writes. |
| 11. Independent retention | Retention commands test all seven valid policy pairs and reject the two incompatible pairs. |
| 12. Retry-safe deletion | [Retention tests](src/extensions/workspace/retention.test.ts) interrupt both dependent rewrites and final unlink, then retry. Release acceptance checks the surviving ticket. |
| 13. Closed project visibility | Retention commands check default and closed views. Release acceptance retrieves an archived project. |
| 14. Graph output | Read-only workspace commands check TTY defaults, tree references, Mermaid and JSON. Release acceptance requests all four formats. |
| 15. Group and command help | Read-only workspace, ticket mutation and project lifecycle commands verify group listings and full invocations. |
| 16. Nested Git repositories | Installation portability exercises a submodule and a nested clone. |
| 17. Stable launcher | Installation portability switches between embedded and PATH installs. [Package verification](scripts/test-package.mjs) exercises the installed bin through `./work/lt`. |
| 18. Human and agent instructions | Workspace initialization checks guide generation. The backlog test requires [human](work/README.md) and [agent](work/AGENTS.md) guides to match the templates on repeat initialization. |
| 19. Complete Jest workflow | Release acceptance covers initialization, dependency changes, selection, completion, closure, reopening and cleanup. |
| 20. CI and emitted executable | [CI](.github/workflows/ci.yml) runs strict TypeScript, ESLint, rule tests, Jest, the prepack build, offline installation and backlog validation on Node 22, 24 and 26. |
| 21. License | [Package verification](scripts/test-package.mjs) checks the installed metadata for `SUL-1.0` and compares the packed license byte for byte with [LICENSE.md](LICENSE.md). |

The first release ships as an npm archive and includes
[Bash completion](README.md#shell-completion) for commands and flags
([SETUP-0007](work/archive/tickets/setup/SETUP-0007.md)).

We cancelled the reviews of [native executables](work/archive/tickets/setup/SETUP-0006.md)
and [additional package managers](work/archive/tickets/setup/SETUP-0008.md) because
npm and embedded checkouts cover current installation needs.
