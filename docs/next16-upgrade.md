# Next 16 upgrade record

Owner: **Quirk-Systems/quirk-feed**. Status: **verified candidate; Constrain release**.
Inspection date: 2026-09-10. Baseline: `1420ef2e8d3efc23519c7a3b88d5c2d18bb61720`.
Original dependency candidate: [PR #5](https://github.com/Quirk-Systems/quirk-feed/pull/5),
head `3e040633c434728ee4882de9bcea92b99c78c7c7`.

## Decision and boundaries

Complete the upgrade to stable **Next 16.3.4**, with matching `@next/env` and
`eslint-config-next`. Preserve the micro-feed, existing posts, public handles,
SQLite schema, and Quirk semantic authority. No merge, deployment, or live data
change is included in this candidate.

The baseline built with Next 15.5.22 and passed nine unit and six browser tests.
PR #5 installed 16.2.12 but failed during legacy `FlatCompat` lint configuration;
its later validation and browser checks were skipped. The eight advisories
applicable to Next 15 had already been patched in 15.5.21; security notes alone
did not require a major upgrade. This pass follows the user's subsequent
authorization to implement the full upgrade.

## Changes with a user benefit

- Native ESLint flat configuration restores validation. Route types are generated
  before type-checking, including on a clean checkout.
- A committed Bun lockfile and aligned runtime files make installations repeatable.
- Node-only, lazy SQLite startup prevents build-time database writes and reuses
  the connection through development reloads. Failed migrations close the
  connection and report the failure instead of silently continuing.
- Server Actions reject file values in text fields, enforce a 16 KiB request
  limit, and return a recoverable message when a write fails. Write-error logs
  include only a diagnostic code, not SQL parameters or post contents. The request limit
  supplements patched framework behavior; it is not a substitute for patching.
- Controlled form fields preserve drafts after rejected or unconfirmed requests,
  prevent editing/double submission while pending, and clear after confirmed saves.
- The timeline orders equal-second timestamps by insertion order and keeps its
  existing 100-post bound. No database migration or timestamp rewrite is needed.
- Read-only diagnostics report installed versions and database integrity; backups
  include WAL data and refuse to overwrite any existing destination.
- Browser tests use a unique database and port, never reuse a running server,
  and exercise write failure/retry and oversized requests in isolation.
- Dependabot configuration no longer requires nonexistent labels or generates
  duplicated commit scopes. The manifest no longer references a nonexistent local
  extensions file; its registry, required policy, and projections are unchanged.

## Dependency dispositions

| Existing candidate             | Disposition in this upgrade                                                                                                    |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------ |
| #5: Next 16.2.12               | Advance to stable 16.3.4, with actual migration work                                                                           |
| #3 / #4: checkout / setup-node | Use version 7 actions and Node 24                                                                                              |
| #8: Tailwind helpers           | Upgrade to Tailwind 4-compatible helper/formatter versions                                                                     |
| #16: native SQLite             | Upgrade better-sqlite3 to 13.0.3 and matching type definitions                                                                 |
| #19: React test transform      | Upgrade plugin-react to 6.1.1 with explicit Vite 8                                                                             |
| #21: testing                   | Upgrade compatible testing packages, including Vitest 5                                                                        |
| #11: path-resolution plugin    | Remove it; Vite 8 supplies native tsconfig path resolution                                                                     |
| #9: ESLint 10                  | Keep ESLint 9.39.5: current React and JSX accessibility plugins do not support 10; update Prettier configuration independently |
| #10: TypeScript 7              | Use TypeScript 6.0.3: typescript-eslint 8.70.0 requires TypeScript below 6.1                                                   |
| #20: Node 26 types             | Match types to supported Node 24 instead of declaring APIs from an untested runtime                                            |

These are compatibility decisions, not suppressed test failures. Existing PRs
remain separate until a maintainer chooses their disposition. Recheck the actual
upstream peer ranges before advancing the deferred majors.

The transitive `@esbuild-kit/core-utils` used by Drizzle tooling still requests
vulnerable esbuild 0.18.20. A documented package override selects **0.28.2**;
verify schema generation as well as the normal build after any change to it.
Remove the override once the parent dependency resolves a patched version itself.

## Security paths and remaining operating limits

The app's public form reaches `createPost`, so Server Action CPU exhaustion and
action-reference disclosure prerequisites exist on affected framework versions.
There are no private action boundaries to infer from the current product. The
repository has no middleware/proxy, locale configuration, dynamic external
rewrites, server-side fetch caching, configured remote images, or Edge actions.
Normal startup is `next start`; a custom external hosting wrapper has not been
inspected. The newer Next 16.3.3 security release is included in 16.3.4.

This is not proof that a deployed instance runs these files. Use `bun run doctor`
inside the serving artifact, and separately verify its startup and proxy settings.
The public feed still needs an access/abuse/moderation/retention decision before
broader exposure. No authentication product or centralized Quirk policy was added.

## Initial upgrade verification receipt

Verified code commit:
[`5da89a670ecc9fe7757edb70de42e53d1c4b27da`](https://github.com/Quirk-Systems/quirk-feed/commit/5da89a670ecc9fe7757edb70de42e53d1c4b27da),
against the baseline above. These results describe the initial upgrade, before
the follow-up review repairs below. The PR's latest CI run covers its current head.

| Evidence                                                                                                      | Result                                                                                                                                                                                                                                                             |
| ------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| [Hosted validation](https://github.com/Quirk-Systems/quirk-feed/actions/runs/34440084445/job/102753106624)    | Frozen install on Node 24.19.0/Bun 1.4.2; format, zero-warning lint, route type generation, TypeScript, 24 tests, and Next 16.3.4 Turbopack production build passed. Validation left tracked files unchanged.                                                      |
| Dependency audit in that job                                                                                  | Zero reported vulnerabilities across 570 packages. This is an advisory-database result, not a guarantee against every vulnerability.                                                                                                                               |
| [Hosted browser tests](https://github.com/Quirk-Systems/quirk-feed/actions/runs/34440084445/job/102753263489) | All 24 cases passed without retries: six cases each in Chromium, Firefox, WebKit, and mobile Chromium.                                                                                                                                                             |
| Browser failure and recovery evidence                                                                         | Forced SQLite failure retained the draft and retry saved one post. A 32 KiB action request exceeded the 16 KiB limit, preserved the draft, and wrote zero rows. Both checks passed in all four browser configurations.                                             |
| Local command checks                                                                                          | The 24 tests also passed with the V8 coverage command. Drizzle schema generation succeeded with no migration changes. The production build did not create the default database.                                                                                    |
| [Semantic governance](https://github.com/Quirk-Systems/quirk-feed/actions/runs/34440084764/job/102753107832)  | Passed with zero registry errors. The shared registry reported 22 missing-alias warnings; the shared workflow also reported its older checkout action runtime. These belong to the central registry/workflow, whose authority is unchanged by this feed candidate. |

The browser tests also cover the empty timeline, posting/reload persistence,
same-second ordering, theme persistence, and narrow-screen overflow. Local browser
execution was blocked by missing container system libraries; browser proof comes
from hosted CI, not an unexecuted local test command.

**Disposition: Constrain.** The upgrade is ready for review in
[PR #22](https://github.com/Quirk-Systems/quirk-feed/pull/22). Repository and isolated
runtime evidence support this candidate; human review, merge/deployment, serving
artifact verification, and the public-access decisions above remain separate.
No live database was accessed and no deployed-version or independently approved
security claim is made. Related dependency PRs remain open until their maintainer
resolves them; the table above records the safe disposition of each proposal.

Observed repair attempts: the initial latest-version install exposed unsupported
ESLint 10 and TypeScript 7 peer ranges. The local native build encountered a
container header-extraction ownership error; supplying unmodified Node headers
extracted without ownership changes allowed the native tests to execute. A new
test hook incorrectly returned a mock function under Vitest 5's teardown semantics;
the hook now returns nothing. Local browser asset downloads initially timed out;
the official fallback supplied Firefox/WebKit, but this container lacks the
system libraries needed to execute them. Hosted CI successfully installed all
browser dependencies. Its first browser run passed 16 cases; eight failure-path
cases stopped at an ambiguous alert locator that also matched Next's route
announcer. Those assertions now target the form's alert, retaining strict
matching and the full recovery/no-write checks.

Reusable deposit: the isolated E2E runner, database recovery fixtures, and serving
artifact diagnostic command are available in this repository. Reuse elsewhere
requires that system's own compatibility check. No cross-system promotion is claimed.

## Follow-up review on 2026-09-10

The Superpowers code review identified two concrete defects in the initial
candidate. Backup transfers previously created the requested destination before
completion; an interrupted process could leave an incomplete file there. Backups
now transfer into a private directory on the destination filesystem and publish
the completed file with a non-overwriting atomic hard link. Two native CLI
regressions reproduce a killed transfer and a competing destination writer.

The form also retained an earlier error or success after the user edited the
next draft. Feedback now clears on either field edit and returns with the next
action response. Five component regressions cover both fields and resubmission.
All seven new regressions failed before their respective fixes and passed after
them. Current full validation and browser evidence are attached to the latest
head in [PR #22](https://github.com/Quirk-Systems/quirk-feed/pull/22/checks).

Supabase was assessed separately. This app uses SQLite-specific schemas,
synchronous queries, `rowid` ordering, file migrations, and local backup commands.
A Postgres migration would need deliberate equivalents for those behaviors,
data-transfer verification, and a target project/access policy. It is not part
of this upgrade, and no Supabase resource or data was changed.

## Current-practice pass on 2026-09-10

Baseline: `f9ce449ff7d3ab09b29decad2959a98d2cb8de9c`. The user authorized this
bounded follow-up to PR #22. Ownership, public-feed behavior, database schema,
and merge/deployment/live-data gates remain unchanged.

- Update Node from 24.19.0 to **24.21.0 LTS**, released September 8, and align the
  declared engine floor with the tested runtime. All 40 direct package versions
  were rechecked against npm metadata: Next 16.3.4, React 19.3.0, Bun 1.4.2 and
  the other installed packages remain current in their supported ranges.
- Retain TypeScript 6.0.3 and ESLint 9.39.5. TypeScript 7 is outside
  typescript-eslint's `<6.1.0` range; ESLint 10 is outside the React lint plugin's
  peer range. Node 26 is the Current line, so this app stays on Node 24 LTS.
- Pin the app's four external CI actions to the full SHAs resolved from their
  upstream version tags. Disable persistent checkout credentials and record
  each job's actual commit and parent SHAs. The organization-owned semantic
  workflow remains centrally controlled; this pass does not change its policy.
- Require a full `integrity_check` on the completed staged backup before atomic,
  non-overwriting publication. Reject corruption and clean staging without
  changing the source. This adds backup verification I/O; it does not prove
  power-loss durability or target-filesystem support.
- Make `doctor` check `rowid` as well as the visible post columns, matching the
  timeline's query needs. A `WITHOUT ROWID` lookalike must fail diagnosis instead
  of receiving a misleading success. Full migration-history validation remains
  outside this diagnostic's claim.

Local evidence on Node 24.21.0/Bun 1.4.2: `bun run validate` passes formatting,
lint, route types, type-checking, 33 tests, and production build. Both new CLI
regressions failed against the preceding implementation and pass after repair.
`bun run db:generate` reports no schema changes, and `bun audit` reports no known
vulnerabilities across 570 packages. An initial native install encountered a
local header-extraction permission failure; retry with locally extracted Node
headers succeeded. Local browser verification was blocked by unavailable browser
support and OS package-install permissions; it is not counted as a pass.
The exact candidate commit and hosted CI/browser results are linked in PR #22.
Earlier receipts remain evidence for their original versions only.
Release disposition remains **Constrain** to a candidate for human review.
Reusable deposit: corrupt-copy and query-incompatible database fixtures alongside
the existing interruption and destination-race cases. Independent operating-host
verification and human acceptance remain outstanding.

## Primary sources

- [Node 24.21.0 LTS release](https://nodejs.org/en/blog/release/v24.21.0)
- [TypeScript ESLint supported dependency versions](https://typescript-eslint.io/users/dependency-versions/)
- [npm Next release metadata](https://registry.npmjs.org/next/latest)
- [React ESLint plugin peer requirements](https://registry.npmjs.org/eslint-plugin-react/latest)
- [GitHub Actions secure-use guidance](https://docs.github.com/en/actions/reference/security/secure-use)
- [SQLite integrity and quick checks](https://sqlite.org/pragma.html#pragma_integrity_check)

- [Next 16 migration guide](https://nextjs.org/docs/app/guides/upgrading/version-16)
- [Next ESLint configuration](https://nextjs.org/docs/app/api-reference/config/eslint)
- [Next 16.3.4 release](https://github.com/vercel/next.js/releases/tag/v16.3.4)
- [Next 16.3.3 security release](https://github.com/vercel/next.js/releases/tag/v16.3.3)
- [Next 16.2.11 advisories](https://github.com/vercel/next.js/releases/tag/v16.2.11)
- [esbuild advisory](https://github.com/evanw/esbuild/security/advisories/GHSA-67mh-4wv8-2f99)
- [Supabase with Drizzle](https://supabase.com/docs/guides/database/drizzle)
- [Supabase data access models](https://supabase.com/docs/guides/database/secure-data)
- Exact dependency versions and integrity hashes: `bun.lock`.

Receipt invalidators: source or dependency changes, changed runtime/hosting,
authentication changes, new middleware/rewrites/fetch/image paths, or new advisories.

## Testing-runtime ripple disposition (2026-12-20)

Follow-up to [issue #35](https://github.com/Quirk-Systems/quirk-feed/issues/35)
and the [Quirk-wide ripple ledger, issue #54](https://github.com/Quirk-Systems/.github/issues/54).
The verification below applies to source commit
`50327772881ad32b596cee403a0b3e30275815c0` (parent
`675fbe12041cd056b5893de30b6ea037e8b2b380`). This follow-up changes this
record only; it does not claim CI on the documentation commit.

**Disposition: Constrain.** Keep this repository's independent Node contract
(`>=24.21.0 <25`, with `.node-version` at `24.21.0`) and the existing testing
packages. No scaffold majors or unrelated dependency changes are warranted.
The tested local runtime was Node `24.22.1` and Bun `1.4.2`; the local Node
patch is inside the declared range, but is not the exact `.node-version` patch.

### Runtime and installed graph

Exact locked package metadata was checked against the installed package
manifests and registry metadata:

| Package | Locked version | Node engine | Relevant peer resolution |
| --- | --- | --- | --- |
| `vitest` | 5.0.5 | `^22.12.0 || ^24.0.0 || >=26.0.0` | Vite `^6.4.0 || ^7.0.0 || ^8.0.0`; jsdom optional peer |
| `@vitest/coverage-v8` | 5.0.5 | No engine declared | Vitest exactly `5.0.5` |
| `jsdom` | 30.0.1 | `^22.22.2 || ^24.15.0 || >=26.0.0` | Optional canvas peer |
| `@testing-library/jest-dom` | 7.0.1 | `>=22` | Vitest `>=0.32`; `@testing-library/dom >=10 <11` |
| `vite` | 8.3.8 | `^20.19.0 || >=22.12.0` | Node types `^20.19.0 || >=22.12.0` |
| `next` | 16.4.6 | `>=20.9.0` | React/React DOM 19 accepted |
| `@playwright/test` / `playwright` | 1.63.0 | `>=20` | Browser binaries installed from the matching Playwright package |
| `undici` override | 8.12.3 | `>=22.19.0` | No peers |

Thus the locked testing lane admits Node 24 from `24.15.0`, but this app's
declared floor is stricter at `24.21.0`; retain that independent decision.
Vitest and its coverage provider match exactly, Vite 8 satisfies Vitest's peer
range, and the DOM/testing-library peer ranges are satisfied. The frozen install
resolved Vitest/coverage `5.0.5`, jsdom `30.0.1`, Vite `8.3.8`, and Playwright
`1.63.0`; the installed graph and `bun.lock` contain no Tinypool. The frozen
install left `package.json` and `bun.lock` unchanged.

### Verification receipt

Commands were run on the checkout above, using Bun 1.4.2 (provided through
`npm exec --yes --package=bun@1.4.2 -- bun ...` because Bun was not initially on
`PATH`):

| Command | Result |
| --- | --- |
| `bun install --frozen-lockfile` | Passed; 470 packages installed; lockfile unchanged |
| `bun run validate` | Passed format, lint, route type generation, TypeScript, 33 unit tests, and production build |
| `bun run test:coverage` | Passed 33 tests; 95.4% statements and 95.18% lines |
| `bun run test:e2e:install` | Installed OS dependencies and browser engines for Playwright 1.63.0 |
| `bun run test:e2e` | Passed all 24 cases across Chromium, Firefox, WebKit, and mobile Chromium |
| `bun audit` | Two moderate entries for GHSA-rfgr-cjwv-66j6; see audit scope below |

The E2E command uses `scripts/e2e.mjs` and `playwright.config.ts`: it created
an isolated temporary database and port, built and started its own production
server, and cleaned up the temporary directory. Recovery/retry and oversized
request cases passed in all four projects. The production build emitted the
existing dynamic-filesystem tracing warning at `src/lib/db/connection.ts:21`;
the build succeeded.

### Audit scope and remaining advisory

The full Bun audit reports vulnerable `semver@6.3.1` and `semver@7.8.5` against
GHSA-rfgr-cjwv-66j6 (moderate; affected ranges `<6.3.2` and `<7.8.6`).
`semver@7.8.6` is not affected. The clean production-only install contains
`semver@6.3.1` under Babel, reachable through Next's `styled-jsx` dependency;
`7.8.5` is from the development graph. The production-reachable `6.3.1`
advisory remains open and is reported, not silently waived or changed as part
of this testing-runtime disposition.

Bun 1.4.2's `bun audit` has no production-only flag and continues to inspect
the whole lockfile after a clean `bun install --production --frozen-lockfile`.
Therefore the full audit is exact to the committed lock, and the isolated
production install establishes the production-reachable version, but a
separate clean production-only audit result cannot be claimed with this Bun
command. No lockfile or dependency change was made to mask that limitation.

**Ledger update:** retain this repo's runtime and dependency lane as verified
locally at the exact source commit above; carry the moderate production
`semver` advisory as a separate follow-up under
[parent ledger #54](https://github.com/Quirk-Systems/.github/issues/54).
This receipt is not a hosted CI result, deployment verification, or merge
authorization.
