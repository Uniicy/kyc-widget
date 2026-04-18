# Releasing `@uniicy/kyc-widget`

This package is published via [Changesets](https://github.com/changesets/changesets)
and a pair of GitHub Actions workflows. Once bootstrapped, the maintainer's
only manual job is reviewing PRs and merging the auto-generated
**"Version Packages"** PR when ready to cut a stable release.

## TL;DR

| I want to…                                 | I do…                                                                |
|--------------------------------------------|----------------------------------------------------------------------|
| Describe a change in a PR                  | `bun run changeset` → commit the generated file                      |
| Test the tip of main from my app           | `npm install @uniicy/kyc-widget@canary`                              |
| Cut a stable `latest` release              | Merge the open "Version Packages" PR                                 |
| Publish a one-off fix without a PR         | Follow [Manual release](#manual-release) below (rare)                |

## Repository topology

This is a **standalone public repo** (`Uniicy/kyc-widget`). The widget
lives here on its own so we can keep npm provenance signing enabled —
npm's sigstore attestations only work when the source repo is public.

The consuming backend (`kyc-verification-service`) references this
package by its npm name (`@uniicy/kyc-widget`). There is no git
submodule or monorepo linkage; dependencies are tracked exclusively
through semver + canary tags.

## First-time bootstrap (do once)

All of these are out-of-band maintainer actions. They are **not** part of
any automated workflow.

### 1. Push the initial commit

```bash
git remote add origin [email protected]:Uniicy/kyc-widget.git
git push -u origin main
```

### 2. Reserve the npm scope (skip if `@uniicy` already exists)

1. Sign in to [npmjs.com](https://www.npmjs.com/).
2. Create the `@uniicy` organization. Make it **public** (free tier) so
   `npm install @uniicy/kyc-widget` works for anyone.
3. Add yourself (and co-maintainers) as owners.

### 3. Mint the npm Automation token

**Pick the right token type — this is the step people get wrong.** Since
2023, npm requires 2FA on every publish by default, so the generic
"Publish" token will hit `E403 - Two-factor authentication or granular
access token with bypass 2fa enabled is required` when CI tries to
publish.

You have **two** token choices that work for CI. Pick one:

**Option A — Classic Automation token (simplest):**

1. Go to **npmjs.com → Avatar → Access Tokens → Generate New Token → Classic Token**.
2. Choose **Automation** (NOT *Publish*, NOT *Read-only*). "Automation"
   is the only classic-token flavour that bypasses 2FA.
3. Copy the value (shown once).

**Option B — Granular Access Token (finer-grained):**

1. Go to **npmjs.com → Avatar → Access Tokens → Generate New Token → Granular Access Token**.
2. Name it (e.g. `kyc-widget CI`).
3. Packages and scopes → **Only select packages and scopes** →
   `@uniicy/*` → **Read and write**.
4. **Enable "Allow this token to bypass two-factor authentication"**.
   Without that box ticked you'll see the same `E403` as above.
5. Copy the value (shown once).

Both tokens are stored as the same GitHub secret (`NPM_TOKEN`); the
workflow doesn't care which flavour you used.

### 4. Add repository secrets

In the GitHub repo → **Settings → Secrets and variables → Actions**:

| Name         | Value                                                     |
|--------------|-----------------------------------------------------------|
| `NPM_TOKEN`  | The Automation token from step 3.                         |

`GITHUB_TOKEN` is provided by Actions automatically. No extra setup needed.

### 5. Enable write permissions for workflows

**Settings → Actions → General → Workflow permissions** →
**Read and write permissions** + **Allow GitHub Actions to create and
approve pull requests**. Required for the Changesets action to open
the Version Packages PR.

### 6. Cut the initial `0.1.0` release

Locally, with the repo clean:

```bash
bun run changeset                # pick minor → write summary (initial release)
git add .changeset/
git commit -m "chore: initial release"
git push origin main
```

When that push lands, the `release.yml` workflow opens a "Version Packages"
PR. Merge it. That merge runs `changeset publish` and puts
`@uniicy/kyc-widget@0.1.0` on both registries with the `latest` tag.

From here, everything is automated.

## Everyday workflow

### Contributor adds a change

1. Open a PR with your code change.
2. From the repo root: `bun run changeset`.
3. Pick **patch**, **minor**, or **major**:
   - **patch** — bug fix, no behavior change for correct usage
   - **minor** — new feature, backward-compatible
   - **major** — breaking change (API rename, removal, contract change)
4. Write a short summary. Markdown is fine; this becomes the
   `CHANGELOG.md` entry.
5. Commit the generated `.changeset/<slug>.md` file with your PR.

### Every push to main

- `ci.yml` runs typecheck + test + build + size budget.
- `canary.yml` publishes `@uniicy/kyc-widget@0.X.Y-canary-<sha>` with the
  `canary` dist-tag to **both** npm and GitHub Packages, signed with
  provenance. Uses `changeset version --snapshot canary` under the hood.
- `release.yml` inspects `.changeset/` and either:
  - opens/updates a **"Version Packages"** PR (if pending changesets exist);
  - or publishes the `latest` tag on both registries (if the last commit
    *was* the merge of that PR).

### Merging the Version Packages PR

Review the diff. It should:

- Bump the version in [package.json](./package.json).
- Write an entry to [CHANGELOG.md](./CHANGELOG.md).
- Delete the consumed `.changeset/*.md` files.

Merge it. CI does the rest.

## npm provenance

Both workflows publish with `NPM_CONFIG_PROVENANCE=true` and
`publishConfig.provenance=true` in [package.json](./package.json). Every
build on npm carries a sigstore attestation binding it to the exact
GitHub Actions run that produced it. The npm page shows a
"Built and signed on GitHub Actions" badge.

This works because the source repo is **public**. Do not flip the repo
private — publishes will start failing with
`E422 Unsupported GitHub Actions source repository visibility: "private"`.

## Token rotation

- **`NPM_TOKEN`**: rotate at least yearly. Mint a new Automation token
  from npmjs.com, update the repo secret, and revoke the old one.
- **`GITHUB_TOKEN`**: auto-rotated per workflow run by GitHub. No action
  needed.

## Upgrade path: npm trusted publishing (keyless)

Once the package has been published at least once, switch away from
`NPM_TOKEN` entirely. npm supports GitHub Actions OIDC tokens, matched
against a pre-registered list of `(org, repo, workflow)` tuples. No
static secret, no rotation, no 2FA-bypass trap.

The workflows already declare `permissions: id-token: write`, so no
code change is needed to *opt in* — just configuration on the npm side.

**Step 1 — Register both workflows as trusted publishers**

1. Go to https://www.npmjs.com/package/@uniicy/kyc-widget/access.
2. Scroll to **Trusted Publishers** → **Add a new trusted publisher**.
3. Publisher: **GitHub Actions**. Fill in:

   | Field              | Value                   |
   |--------------------|-------------------------|
   | Repository owner   | `Uniicy`                |
   | Repository name    | `kyc-widget`            |
   | Workflow filename  | `canary.yml`            |
   | Environment name   | *(leave empty)*         |

4. **Add**. Repeat with workflow filename `release.yml` — each workflow
   needs its own entry because trusted-publisher rules are matched per
   workflow file.

**Step 2 — Drop the token from the workflows**

In [.github/workflows/canary.yml](./.github/workflows/canary.yml) and
[.github/workflows/release.yml](./.github/workflows/release.yml) remove
the `NODE_AUTH_TOKEN: ${{ secrets.NPM_TOKEN }}` lines from the npm
publish steps (keep the env for GitHub Packages — that still uses
`GITHUB_TOKEN`). The npm CLI automatically picks up
`ACTIONS_ID_TOKEN_REQUEST_URL` / `ACTIONS_ID_TOKEN_REQUEST_TOKEN`
that the runner populates when `id-token: write` is granted.

**Step 3 — Delete the secret**

Once a canary run has succeeded without `NPM_TOKEN`, remove the secret
from **Settings → Secrets and variables → Actions** so it can't leak
accidentally.

## Manual release

In the rare case GitHub Actions is unavailable:

```bash
# On a clean main branch:
bun install --frozen-lockfile
bun run build
bun run test

# Bump + write changelog + delete consumed changesets:
bun run version-packages

# Publish to npm (requires you to be logged in or NPM_TOKEN in env):
bun run release
```

Then push the version commit + the generated tag to main.

## Troubleshooting

- **`E403 Two-factor authentication or granular access token with bypass
  2fa enabled is required`**: the `NPM_TOKEN` secret is a classic
  *Publish* token (or a granular token without the "bypass 2FA"
  checkbox). Rotate it to an **Automation** classic token or a granular
  token with bypass enabled. See [step 3](#3-mint-the-npm-automation-token).
  You'll often see this message *after* provenance was already signed to
  sigstore — that's normal; npm aborts at the final metadata write, so
  the package still isn't actually published.
- **`E422 Unsupported GitHub Actions source repository visibility:
  "private"`**: the repo was flipped private. Flip it back to public;
  npm provenance only works from public sources.
- **"You cannot publish over the previously published versions"**:
  someone already published that version. Inspect the registry
  (`npm view @uniicy/kyc-widget versions --json`) and cut a new bump.
- **Changesets PR keeps reopening**: you merged it without letting
  `changeset publish` run. Delete the local tag if present, rerun the
  workflow from the Actions tab.
- **Provenance attestation fails**: confirm the repo has
  `id-token: write` in the workflow permissions (already set in both
  workflows).
