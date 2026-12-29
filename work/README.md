# Local Tickets

Project specifications live in [projects](projects/) and work items in
[tickets](tickets/). Run the launcher from the repository root.

```sh
./work/lt project list
./work/lt ticket add "Describe the work"
./work/lt ticket list --ready
./work/lt ticket next
./work/lt validate
```

Use `./work/lt project add ID` to plan another project and
`./work/lt project start ID` to activate it. Select it with
`--project ID` when adding tickets.

Run `./work/lt init` with the original installation options to restore
missing files. Preview pending retention with `./work/lt clean --dry-run`
before applying it with `./work/lt clean`.
