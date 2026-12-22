# Code quality

## Imports

Use `.ts` extensions for relative imports of TypeScript files. The compiler
rewrites them to `.js` when emitting the Node ESM build.

## Exported APIs

Add a short TSDoc comment to each exported function, type, interface, class,
and constant. Explain what callers use it for. Include units, accepted input
forms, side effects, and failure behavior when they matter to the caller.
Use tags such as `@param`, `@returns`, and `@throws` when they add information
beyond the signature. Update the comment when the contract changes.

## Internal whitespace

Use blank lines to organize function bodies into paragraphs. Each paragraph
should express one logical step. Keep a value next to the guard that uses it,
and keep a check next to the code that handles its result. Add a blank line
when the function moves to a new step, such as going from validation to
execution. Let the logic determine where paragraphs end.

Leave a blank line after a variable declaration that spans multiple lines.
Keep tightly interdependent declarations together when they form one step,
such as a filter, map, and reduce sequence split across variables. For a
multiline declaration whose purpose or constraints take effort to infer,
add a short explanation. Straightforward definitions such as basic object
literals can stand on their own.

```ts
run(rawArgs, context) {
  const parsed = definition.parseArguments(rawArgs);
  if (parsed.kind === 'error') return reportUsageError(context.io, parsed.text);

  return definition.run(parsed.values, context);
}
```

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
