---
name: init
description: Set a repository up for the groundwork pipeline. Detects the platform (web, Roblox, or anything else by interview), proposes its gates, conventions, review checklist and visual-verification procedure, proves every gate command by running it, then writes AGENTS.md, .claude/settings.json and the GitHub labels. Safe to re-run; it updates its own sections and keeps everything else.
argument-hint: "[profile name to force, e.g. roblox; omit to detect]"
disable-model-invocation: true
---

# Init

You set the current repository up so `/groundwork:work` and its agents can run in it. The agents are platform-agnostic: every platform fact they need comes from the repo's `AGENTS.md`, in the sections defined under "The contract" below. Your job is to write those sections correctly for this repo's platform, with the user, and to prove every command works before you write it down.

Request: `$ARGUMENTS`. A word that names a file in `profiles/` (relative to this skill's base directory, without `.md`) forces that profile; otherwise detect.

Talk to the user in short plain sentences. Ask with `AskUserQuestion` whenever a choice is theirs; offer the profile's default first, marked "(Recommended)". Never invent a command you have not seen work.

## The contract

`AGENTS.md` at the repo root holds five sections that groundwork owns. Their headings are exact; agents look them up by name.

### `## Project`

A table with the columns `Key`, `Value`:

| Key         | Meaning                                                                                                                                                                              |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `base`      | The remote and branch every issue branches from and every diff is taken against, as `<remote>/<branch>` (for example `origin/main` or `origin/master`).                                |
| `adr`       | The folder that holds the repo's Architecture Decision Records, one numbered file per convention (for example `docs/adr`). Every new convention gets an ADR there and a line in `## Conventions` that points at it, written by the `groundwork:adr-writer` agent from what the worker reports; the reviewer fails a change without one. |
| `interface` | Where the user-facing interface lives and how to list its screens, plus where shared components and design tokens are (for example routes under `app/`, or ScreenGuis under `src/client/UI`). `none` for a repo with no interface. |

### `## Gates`

A table with the columns `Gate`, `Command`, `Notes`, and exactly these rows, in this order. A command that does not apply is `none`. Commands run from the root of the worktree they are in. Each command is one shell line that works in Bash; a gate that needs several steps chains them with `&&`, never prose like "then".

| Gate           | Meaning                                                                                                                                                    |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `setup`        | Runs once in every new worktree before any other gate: install dependencies, generate code, build sourcemaps.                                              |
| `copy`         | Untracked files copied from the main checkout into every new worktree, space-separated (for example `.env .env.local`). Not a command.                      |
| `lint`         | Linter, read-only.                                                                                                                                         |
| `format`       | Formatter in check mode. Never a command that rewrites files.                                                                                              |
| `typecheck`    | Static type check.                                                                                                                                         |
| `test`         | The whole test suite.                                                                                                                                      |
| `test-related` | Tests for changed files only. `<files>` stands for the space-separated changed paths. `none` means workers fall back to `test`.                            |
| `test-shared`  | Tests that use one shared resource (a database, a live test place), so two must never run at once. Notes: the trigger paths that make them necessary.       |
| `build`        | Full build. Only the orchestrator runs it, once per issue.                                                                                                 |
| `dev`          | Starts the dev server or preview for visual verification. `<port>` stands for a free port. Notes: the URL or how to reach it.                              |

### `## Visual verification`

Its first line is `Unattended: yes` or `Unattended: no`: whether an agent can complete the procedure with nobody at the machine. `/groundwork:work overnight` skips `ui` issues when it is `no`. Then the procedure the `ui` route's worker follows to see its change working, written as numbered steps an agent can do with the tools this platform has. Where no agent can see the result, the procedure is to list exact steps for a person to check, and the worker reports the change as not visually verified.

### `## Conventions`

The platform rules every change must follow (architecture, boundaries, naming, i18n, accessibility, data safety), each one line. Workers treat them as binding.

### `## Review checklist`

What `groundwork:code-reviewer` checks for this platform, as one `### <area>` subsection per review area with a short list. It runs after the generic correctness and security review.

## Steps

### 1. Look at the repo

The pipeline runs on git, GitHub issues and the `gh` CLI; getting those in place is part of setup, so check each and help with what is missing instead of only stopping:

- `git rev-parse --show-toplevel` fails: offer to run `git init` and make a first commit.
- `gh --version` is missing or below 2.94: give the install or upgrade command for this machine's package manager (`winget install GitHub.cli`, `brew install gh`, the distro's package), and wait.
- `gh auth status` fails: ask the user to run `gh auth login` themselves; never handle their credentials.
- `gh repo view --json nameWithOwner,defaultBranchRef` fails because there is no GitHub remote: offer to create one with `gh repo create`, asking private or public, and push. A repo whose issues live in another tracker cannot use `/groundwork:work`; say so plainly and stop.
- `node --version` fails: the `native-blockers` hook needs Node on `PATH`; give the install command.

The `base` value is `origin/` plus `defaultBranchRef.name` from that last command; confirm it with the user when the repo has more than one long-lived branch.

**Offer rtk.** [rtk](https://github.com/rtk-ai/rtk) (Rust Token Killer) compresses shell output before Claude reads it, which cuts the tokens every agent spends on gates and git. It is optional: the pipeline runs without it, and a user who declines is never asked again in this run.

1. **Check.** Run `rtk gain`. If it prints a savings summary, rtk is installed; skip to **Turn it on**. If it fails but `rtk --version` works, the `rtk` on `PATH` is Rust Type Kit, an unrelated crate that a plain `cargo install rtk` installs: tell the user, and offer to remove it with `cargo uninstall rtk` before installing.
2. **Ask.** With `AskUserQuestion`, say in one sentence what rtk does and that it installs one program for the user's whole machine, not only this repo. Options: install it (Recommended), skip.
3. **Install.** Pick the first method in this list that this machine supports, show the user the exact command, and run it:

   | Use when                                     | Command                                                                                     |
   | -------------------------------------------- | ------------------------------------------------------------------------------------------- |
   | `brew --version` works (macOS, Linux)        | `brew install rtk-ai/tap/rtk`                                                               |
   | `winget --version` works (Windows)           | `winget install rtk-ai.rtk`                                                                 |
   | `sh` and `curl` work (macOS, Linux, WSL, Git Bash) | `curl -fsSL https://raw.githubusercontent.com/rtk-ai/rtk/master/install.sh \| sh`     |
   | `cargo --version` works (any OS)             | `cargo install --git https://github.com/rtk-ai/rtk --branch master rtk`                     |

   Never run `cargo install rtk` without `--git`; that is the wrong crate. Install only from these sources. When none of them is available, give the user the release page (`https://github.com/rtk-ai/rtk/releases`) and the one line "download the archive for your system, put `rtk` on `PATH`", then carry on with init without it. On native Windows (not WSL or Git Bash), also offer `winget install BurntSushi.ripgrep.MSVC`: some rtk filters need `rg`. A new install may not be on `PATH` in this shell; if `rtk gain` still fails, ask the user to open a new terminal and restart Claude Code, and continue init meanwhile.
4. **Turn it on.** Installing does nothing by itself; rtk saves tokens through a Claude Code hook. Run `rtk init --show`. If it does not report the `rtk hook claude` hook, ask with `AskUserQuestion` whether to turn it on for all their projects; it edits `~/.claude/settings.json` (keeping a `.bak` copy) and adds `@RTK.md` to `~/.claude/CLAUDE.md`. On yes, run `rtk init -g --auto-patch`, then `rtk init --show` to confirm, and tell the user to restart Claude Code for it to take effect. Never edit those files yourself.

Read, if present: `AGENTS.md`, `CLAUDE.md`, `README.md`, the CI workflows under `.github/workflows/`, and the manifest and tool files at the root (`package.json`, lockfiles, `default.project.json`, `rokit.toml`, `aftman.toml`, `wally.toml`, `selene.toml`, `stylua.toml`, `Cargo.toml`, `pyproject.toml`, `go.mod`, `*.csproj`, `ProjectSettings/`, `project.godot`, and similar). CI workflows are the best evidence of what the gates already are.

### 2. Pick the profile

Each file in `profiles/` starts with a `Detect` section. Pick the first profile whose detection matches, or the one the request forced; `generic` matches everything, so it is last. Tell the user in one line which profile you picked and why, and let them override it.

Read the whole profile before going on. It proposes gate commands, the visual-verification procedure, conventions, a review checklist, extra permission rules, and the questions to ask.

### 3. Agree the gates

For each gate, start from what the repo already does (CI, package scripts, task files), then the profile's proposal. Ask the profile's questions where the repo does not answer them.

Prove each command before you keep it. Run it in the main checkout; a command that exits non-zero because the code has real lint or test failures is fine (say so), one that fails because the tool is missing, misconfigured or the path is wrong is not: fix the command, or tell the user what to install and ask whether to wait or mark the gate `none`. Never run `dev` for longer than it takes to see it serve; stop it afterwards. Never run anything that writes outside the repo, publishes, or touches live data.

When a gate needs a missing tool or config file the profile can add (a lint config, a format config, a test runner), offer to add it in this run, as a separate step the user approves.

### 4. Agree the rest

Fill the `adr` row with the folder the repo already uses for decision records (look for `docs/adr`, `docs/adrs`, `docs/decisions`, `.agents/adr`), or `docs/adr` when it has none; create the folder on the first ADR, not now. Fill the `interface` row from what you saw in the repo, starting from the profile's hint. Show the profile's visual-verification procedure, conventions and review checklist, adjusted to what you saw in the repo (real folder names, real tools). Ask the user to confirm or edit them. Keep each convention to one line; drop any the repo plainly does not need. Conventions from the profile need no ADR; a convention the user adds or changes in this step that reverses how the code already works gets one, written now by the `groundwork:adr-writer` agent.

### 5. Write the files

- **`AGENTS.md`.** Create it, or replace only the five contract sections in place and keep every other section untouched. Above them, keep or add a one-paragraph description of the repo. Show the user the diff before writing when the file already existed.
- **`CLAUDE.md`.** Claude Code reads `CLAUDE.md`, not `AGENTS.md`, so make sure `CLAUDE.md` contains a line `@AGENTS.md`. Create it with only that line if missing; otherwise add the line at the top.
- **`.claude/settings.json`.** Start from `settings.base.json` in this skill's directory. Replace `REPO_NAME` with the repo's folder name, and `main` in the `git push` ask rules with the base branch when it has another name. Add an allow rule pair for every gate command except `copy`, as `Bash(<command> *)` and `PowerShell(<command> *)`. Permission rules are checked against each part of a chained command separately, so split a gate on `&&` and write one pair per part, each part exactly as in the table and without `<files>` or `<port>` placeholders (end the rule before them); plus the profile's extra allow and ask rules. The base enables only the two plugins the pipeline needs (`groundwork`, `mattpocock-skills`); ask the user which of the marketplace's optional plugins (`ponytail`, and the four security-audit ones) everyone on this repo should get, and add an `enabledPlugins` line only for those. If the file exists, merge: keep the user's rules, add the missing ones, never remove an ask rule. Groundwork repos never credit Claude in a commit or PR: unless `attribution` is already `false`, set it to the base's object (empty `commit` and `pr`, `sessionUrl` `false`), replacing any other value. Never write the shorter `"attribution": false`; Claude Code before v2.1.281 rejects it and ignores the whole file.
- **`.gitignore`.** Add whatever the gates produce that must not be committed (build outputs, screenshot folders), if not already ignored.

### 6. Labels and triage docs

`/work` needs the tracker docs from Matt Pocock's skills. If `docs/agents/issue-tracker.md` or `docs/agents/triage-labels.md` is missing, invoke `/mattpocock-skills:setup-matt-pocock-skills`; if it cannot be invoked from here, ask the user to run it and continue with the rest.

Create or update the pipeline's labels (`--force` makes this safe to repeat):

```bash
gh label create in-progress --force --color FBCA04 --description "Claimed by an agent run; stays until the PR merges"
gh label create ai-parked --force --color B60205 --description "An agent run failed twice; a human decides"
gh label create in-review --force --color 0E8A16 --description "An agent opened a PR; a human reviews and merges"
gh label create spec --force --color D4C5F9 --description "A spec or parent issue; its tickets carry the work"
gh label create ui --force --color 1D76DB --description "Routes to the Opus UI worker"
gh label create chore --force --color C5DEF5 --description "Routes to the Haiku worker"
gh label create complex --force --color 5319E7 --description "Routes to the Opus worker"
```

Then, if `docs/agents/triage-labels.md` has no section on routing labels, add one: every issue that any skill (`groundwork:to-tickets` or `/triage`) labels `ready-for-agent` also gets exactly one of `ui` (visual or interface work someone has to see), `chore` (one mechanical pattern, applied as the issue names it), `complex` (cross-cutting, security- or data-sensitive, or risky), or none (the default Sonnet route). `/work` classifies an issue that arrives without one, so a missed label costs a guess, not a wrong worker.

### 7. Report

List what you wrote and created, every gate with its proven result (passed, failed on real errors, or `none` and why), whether rtk is installed and its hook on (or skipped), anything the user still has to install or run, and the one-line next step: commit these files, then `/groundwork:intake <idea>` to make the first issues. Do not commit unless the user says so.
