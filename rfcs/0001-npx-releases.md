# GitHub releases and version-pinned npx launchers

**Proposed** · Extends the [Local Tickets RFC](../rfc.md)

Teams should be able to initialize a workspace with Node.js and npx, commit
the generated launcher, and run the same CLI version across developer machines,
agents and CI. The proposed distribution uses prebuilt GitHub release archives.
It requires no npm publication, global install, source build or submodule in
the consuming repository. Existing PATH and embedded installations keep their
current behavior.

## Install once, upgrade deliberately

After the first release that supports this workflow, initialize from the
consuming repository. These examples use the default workspace and npm 12.

```sh
npx --allow-remote=root https://github.com/Ross-Alexandra/local-tickets/releases/latest/download/local-tickets.tgz init --npx
./work/lt version
./work/lt validate
./work/lt set-version --list
./work/lt set-version latest
./work/lt set-version 0.3.1
```

The example version is illustrative. Earlier npm versions can omit
[`--allow-remote=root`](https://docs.npmjs.com/cli/v12/using-npm/config/#allow-remote).
The generated launcher must account for the npm version on the machine
running it, which can differ from the machine that initialized the workspace.

The running package knows its own version. Use that version during init so a
release appearing mid-install cannot change the pin. Keep the version in the
executable `<workspace>/lt` alongside the existing root resolution. A version
change should be easy to review in Git.

```diff
-version='0.3.0'
+version='0.3.1'
```

Each invocation runs npx with prompt suppression and a URL of the form
`https://github.com/Ross-Alexandra/local-tickets/releases/download/v<version>/local-tickets.tgz`.
Forward `--root "$root" "$@"` and propagate the process exit code. Ordinary
commands never resolve latest. Plain reinitialization preserves a recognized
launcher and pin. Switching installation modes requires `--replace lt`.
No new field in `.local-tickets` is needed.

## Publish a tested archive

Maintainers choose a SemVer bump, review the version commit and push the
corresponding annotated tag, for example with `npm version minor` and
`git push --follow-tags`. A tag workflow checks that the tag matches the
package version, runs CI, packs the compiled CLI and tests the exact bytes
to be published. Keep the existing `prepack` build and dependency-free runtime.

Attach `local-tickets.tgz` and its SHA-256 checksum to the tagged GitHub
release with generated notes. Keep the filename stable for GitHub's
[latest release link](https://docs.github.com/en/repositories/releasing-projects-on-github/linking-to-releases).
Publish only after both assets are present. Keep prereleases out of latest
and never overwrite a published version. Checksums support manual verification.
An npx URL alone does not enforce those checksums.

## Select a release

The CLI recognizes a managed launcher by validating the pin and comparing
the file with the generated template. Reject edited, PATH and embedded
launchers with instructions appropriate to the installation.

- `set-version <version>` selects an exact supported stable release.
- `set-version latest` resolves GitHub's latest stable release once and
  stores its concrete version. Selecting the current version is a no-op.
- `set-version --list` reads paginated release metadata, shows eligible
  versions newest first and marks current and latest. It never writes files.

Share the release lookup and eligibility rules. Require a valid version tag,
the expected asset and a release supporting version switching. Construct
download URLs from the fixed repository and validated version. Probe the
candidate's `version` before atomically replacing the launcher, preserving
executable permissions. On failure keep the previous launcher intact.
Changing the pin does not migrate ticket data. Check release notes for
schema compatibility before downgrading and run `./work/lt validate` afterwards.

## Rollout and trade-offs

Ship the first stable managed launcher with version switching available.
Record that release as the compatibility floor. Older archives such as
`v0.1.0` lack the required management commands. To recover a broken launcher,
rerun the bootstrap command with `--replace lt` after reviewing local edits.

npx adds startup time and may require network access even with a warm cache.
Test two successive releases against the same npm cache. If the moving URL
serves stale code, resolve the latest tag before invoking the versioned URL.
Offline installation and a standalone binary remain separate future work.

## Delivery order

1. [CLI-0001](../work/tickets/cli/CLI-0001.md) automates release packaging.
2. [CLI-0002](../work/tickets/cli/CLI-0002.md) generates pinned launchers.
3. [CLI-0003](../work/tickets/cli/CLI-0003.md) implements version switching.
4. [CLI-0004](../work/tickets/cli/CLI-0004.md) adds release discovery.
