<!-- local-tickets
{
  "id": "TICKET-0009",
  "title": "Share CLI option definitions between parsing and help",
  "project": "tickets",
  "status": "done",
  "priority": 0,
  "blockedBy": ["TICKET-0003"],
  "createdAt": "2026-12-23T05:33:50Z"
}
-->

# Share CLI option definitions between parsing and help

Follow up on [TICKET-0003](TICKET-0003.md). Commands such as `ticket list`
declare their accepted flags in the parser and repeat their spellings in
handwritten help. A flag can change in one place and leave the other out of
date.

## Scope

- Define each option in a typed config with its parser type and required help
  text. Include short aliases and display labels for option values where
  applicable.
- Give the parser and help renderer the same config through command
  registration. Generate option help from the registered definitions.
- Convert the existing global and command options. Keep command-specific
  validation, such as checking the value of `--status`, in the command's
  argument parser.

An option definition for `ticket list` could look like this.

```typescript
const listOptions = {
  ready: { type: 'boolean', help: 'Include only ready tickets' },
  status: { type: 'string', valueName: 'STATE', help: `Filter by ${ticketStatusChoices}` },
} as const satisfies CommandOptions;
```

## Acceptance criteria

- Adding, renaming, or removing a declared option changes both what the
  parser accepts and what help displays through a single edit. TypeScript
  rejects option definitions without help text.
- The parser still infers string and boolean option values from each
  definition. Command-specific validation and defaults retain their behavior.
- Top-level and nested help show the existing flags, short aliases, and
  value labels. Help still works outside a workspace.
- Automated tests verify that the same option definitions drive parsing and
  help, including an option that takes a value and one with a short alias.
