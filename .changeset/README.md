# Changesets

This folder is managed by [Changesets](https://github.com/changesets/changesets).
Each Markdown file captures the **intent** of a change to `@uniicy/kyc-widget`.

## When do I add a changeset?

Whenever your PR introduces a user-observable change: a new feature, a
fix, a deprecation, a breaking change. Internal-only refactors with no
behavior change don't need one.

## Workflow

1. Make your code change in a branch.
2. From the repo root, run:
   ```bash
   bun run changeset
   ```
3. Pick the semver bump:
   - **patch** — bug fix, no behavior change for correct usage
   - **minor** — new feature, backward-compatible
   - **major** — breaking change (API rename, removal, contract change)
4. Write a short summary that will land in `CHANGELOG.md` (markdown is fine).
5. Commit the generated `.changeset/<slug>.md` file **with your PR**.

## What happens when you merge?

- **Every merge to `main`** → CI publishes a canary build
  (`@uniicy/kyc-widget@canary`) so you can verify the change against your
  integration right away.
- When **one or more changesets are pending**, Changesets opens (or updates)
  a **"Version Packages"** PR that bumps the version and writes changelog
  entries. Merging that PR triggers a `latest` publish to both npm and
  GitHub Packages.

## Advanced: empty changeset

Use `bun run changeset --empty` when merging a docs-only or refactor-only
PR where you still want to rev the package (rare).
