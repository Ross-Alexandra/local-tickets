# Code quality

## Readability on the first pass

Write for a reviewer who is seeing the code for the first time. Make it easy
to tell what the code does, what ends each branch or loop, and what happens
when an input or operation fails.

- Prefer familiar, explicit control flow. Use `while (true)` for a loop whose
  exit conditions are in its body. Keep those exits easy to spot.
- Name values and condition checks by their role. For example,
  `hasWindowsDrivePrefix` tells the reader why a regular expression is part
  of path validation. Keep simple conditions inline when they already read
  clearly.
- Give complex work a clear boundary. Separate steps such as parsing input,
  validating it, and acting on it. Extract a helper when its name and
  inputs tell the reader what they can rely on. Keep details in the caller
  when a helper would make the reader jump elsewhere to follow a simple step.
- Use names and control flow to show what happens. If a dense expression
  such as a regular expression still takes effort to read, add a short
  comment immediately above it. Explain what the expression does in this
  context and why its constraints or edge cases matter.
- Spend extra lines where they make behavior easier to verify. Preserve
  validation and error handling when simplifying code, including for
  missing input and operations that can fail partway through.

Before finishing a change, read each changed function from top to bottom as
if you had never seen it. Check that you can follow the normal path, find
each exit and error path, and tell which helper handles each complex step.
Rewrite any expression you had to mentally unpack to understand its purpose.

## Explicit is better than implicit

Write for the person reading the code for the first time. Prefer a named
option, a visible default, or a clear branch when it saves the reader from
guessing. A few extra lines are worth it when they make it clearer what the
code will do.

Make the details that affect behavior visible at the point where they matter.
A caller should be able to tell what an argument means. A reviewer should be
able to see when a default applies, what the operation changes, and how failure
is handled. Use inference where the meaning is already clear from the
surrounding code.

- **Name inputs by their role.** Include units, path bases, or other context
  when they affect how a value is used. Use named options when positional
  arguments would make a call hard to interpret.
- **State defaults at the boundary that applies them.** Handle missing input
  where it is parsed or validated. Keep missing, empty, invalid, and explicitly
  disabled values distinct when they have different meanings. Apply the
  default once so downstream code can work with the resolved value.
- **Show consequential actions in the workflow.** Make filesystem changes,
  subprocess calls, and error handling apparent from the function calls and
  control flow. Name helpers for the work they actually do.
- **Use types to express meaningful distinctions.** Give distinct states
  distinct representations when callers need to handle them differently.
  Keep type inference for straightforward local values whose meaning is
  already clear.

Before finishing a change, ask what a reviewer would have to infer from
truthiness, argument position, initialization order, or a helper's hidden
behavior. Make that information explicit when a wrong assumption would
change how the reviewer understands the code.

## String enums

Define named sets of string values, such as workflow statuses, with a const
object and derive the union type from its values. Define the corresponding
`isTypeName` type guard alongside the type in `types.ts`. Use the object's
members in comparisons and derive runtime validation and lists of allowed
values from `Object.values`. This keeps the type, validation, and diagnostics
in sync when a value is added.

```typescript
/** Lifecycle states stored in project metadata. */
export const ProjectStatus = {
  planned: 'planned',
  active: 'active',
  closed: 'closed',
} as const;

/** A lifecycle state supported by project metadata. */
export type ProjectStatus = (typeof ProjectStatus)[keyof typeof ProjectStatus];

const projectStatuses: readonly string[] = Object.values(ProjectStatus);

/** Check whether a value names a supported project lifecycle status. */
export function isProjectStatus(value: unknown): value is ProjectStatus {
  return typeof value === 'string' && projectStatuses.includes(value);
}
```

## Imports

Use `.ts` extensions for relative imports of TypeScript files. The compiler
rewrites them to `.js` when emitting the Node ESM build.

## Exported APIs

Add a short TSDoc comment to each exported function, type, interface, class,
and constant. Explain what callers use it for. Include units, accepted input
forms, side effects, and failure behavior when they matter to the caller.
Use tags such as `@param`, `@returns`, and `@throws` when they add information
beyond the signature. Update the comment when the contract changes.

## Function order

Apply this rule when creating a source file, adding or moving a top-level
function, or reorganizing a file's implementation. It covers top-level function
declarations and functions assigned to top-level variables, including arrow
functions. Keep nested functions and callbacks with the code that uses them.

Put all exported function implementations before private functions. Within
each group, place the functions most important to understanding the file first.

- **Exported functions.** Start with the main entry point or the operation that
  best explains the file's purpose. If the exports form a workflow, put them in
  the order a caller would use them. If they are independent, put central or
  widely used operations before specialized ones.
- **Private functions.** Start with the helpers that perform the major steps of
  the exported workflow. Within a workflow, follow the order in which helpers
  are first called. If several workflows share helpers, put broadly used
  helpers before specialized ones when that makes the file easier to follow.

Preserve initialization order when moving a function-valued declaration would
change behavior.

## Internal whitespace

Use blank lines to organize function bodies into paragraphs. Each paragraph
should express one logical step. Keep a value next to the guard that uses it,
and keep a check next to the code that handles its result. Add a blank line
when the function moves to a new step, such as going from validation to
execution. Let the logic determine where paragraphs end.

Leave a blank line before an inline comment that follows code. Put the comment
immediately above the statement or declaration it explains. Skip the blank line
when the comment starts a block or when keeping it next to the preceding code
is important, such as for a tool directive that requires specific placement.

When a guard rejects an invalid value, keep the value declaration and guard
together. Add a blank line before the success path, including when it simply
returns the validated value. Check this transition when reviewing changed
functions.

```ts
const directory = realpathSync(path);
if (!statSync(directory).isDirectory()) throw new Error('Expected a directory.');

return directory;
```

Leave a blank line after a variable declaration that spans multiple lines.
Keep tightly interdependent declarations together when they form one step,
such as a filter, map, and reduce sequence split across variables. For a
multiline declaration whose purpose or constraints take effort to infer,
add a short explanation. Straightforward definitions such as basic object
literals can stand on their own.

```ts
run(rawArgs, context) {
  const parsed = definition.parseArguments(rawArgs);
  if (parsed.kind === ArgumentResultKind.error) return reportUsageError(context.io, parsed.text);

  return definition.run(parsed.values, context);
}
```

## Error context

Pass context into a function when it affects the operation. When context
only affects the diagnostic, add it at the call site that knows it. For
example, a path validator owns the rule that failed, while the configuration
reader knows which field supplied the path. A function that interprets a
field directly can name it in its own diagnostics.

Use a typed error when a caller needs to recognize a failure and add context
or handle it differently. Keep the reason and its wording with the error.
Catch the failures you can meaningfully translate, let unrelated failures
propagate, and preserve the original error as `cause` when wrapping it.
Document failure behavior callers need to know about with `@throws`.

## CLI boundaries

Validate user input before invoking a command handler. Bind the real output
streams and set the process exit status at the entry point. Handlers write
through the supplied I/O interface and return an exit code, so tests can
capture both streams and the status. Keep workspace I/O inside command execution so importing a
command is safe. See [ARCHITECTURE.md](ARCHITECTURE.md) for the source layout
and registration flow.

## Testing internal behavior

Prefer testing through the executable or another production entry point.
Tests may mock existing boundaries, such as the command registry.
Keep functions private when their only caller is inside the same module.
Extract a function into an internal module when it has a distinct production
responsibility and a production caller can use the new module. Tests can
import that same internal export without making it part of the supported
package API. Avoid exports added solely to give tests access.

## Verification

Run `npm run ci` to type-check, lint, test, and build the CLI. When behavior
changes, exercise the affected command through its normal entry point.
