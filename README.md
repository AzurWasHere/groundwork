# groundwork

A Claude Code plugin marketplace that works on any platform. The `groundwork` plugin runs GitHub issues through to pull requests with routed worker agents, gates and a code review. None of it is tied to one stack: `/groundwork:init` sets each repo up for its own platform (web, Roblox, or anything else by interview) and writes the commands and rules the agents follow.

## Install

### The easy way: paste this into Claude Code

Open Claude Code in the folder of the project you want to work on, paste the whole block, and answer its questions.

```text
Install the groundwork plugin for me and get this project ready to use it. I am not a programmer, so use plain language, do the steps yourself, and only ask me when you truly need me.

1. Check that these exist and tell me, in one line each, what is missing and the exact command to install it on my computer: git, the GitHub CLI (gh, version 2.94 or newer), and Node.js. If gh is not logged in, ask me to run "gh auth login" myself and wait. Never ask for my passwords or tokens.
2. Run these commands, one at a time, and stop to tell me if one fails:
   claude plugin marketplace add AzurWasHere/groundwork
   claude plugin install groundwork@groundwork
   claude plugin install mattpocock-skills@groundwork
3. Do not install anything else, and do not install from any other source.
4. Tell me to type /reload-plugins (or restart Claude Code if that does not work), and then to type /groundwork:init so the project gets set up. Explain in two sentences what /groundwork:init will ask me.
5. After that, tell me the one command I will use most: /groundwork:one-shot followed by what I want built, in my own words.
```

### By hand

In Claude Code:

```
/plugin marketplace add AzurWasHere/groundwork
/plugin install groundwork@groundwork
/plugin install mattpocock-skills@groundwork
/plugin install ponytail@groundwork
```

Or from a shell:

```bash
claude plugin marketplace add AzurWasHere/groundwork
claude plugin install groundwork@groundwork
claude plugin install mattpocock-skills@groundwork
claude plugin install ponytail@groundwork
```

Pull updates with `/plugin marketplace update groundwork`.

Then open the repo you want to work in and run `/groundwork:init`.

## How it stays platform-agnostic

Every agent reads its platform facts from the repo's `AGENTS.md`, in five sections that `/groundwork:init` writes:

| Section                  | What it holds                                                                                                         |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------- |
| `## Project`             | `base`: the remote and branch issues start from (`origin/main`, `origin/master`, ...). `interface`: where the UI lives and how to list its screens. `adr`: the folder for Architecture Decision Records. |
| `## Gates`               | One command per gate: `setup`, `copy`, `lint`, `format`, `typecheck`, `test`, `test-related`, `test-shared`, `build`, `dev`. |
| `## Visual verification` | How the `ui` worker sees its change: a browser, Roblox Studio through its MCP server, or steps for a person. Starts with `Unattended: yes` or `no`. |
| `## Conventions`         | The platform's binding rules, one line each.                                                                          |
| `## Review checklist`    | What the code reviewer checks on this platform, after its generic correctness and security pass.                      |

`/groundwork:init` detects the platform, then starts from a profile in [`plugins/groundwork/skills/init/profiles/`](plugins/groundwork/skills/init/profiles/):

| Profile    | Detects                                                          | Proposes                                                                                                          |
| ---------- | ---------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `web-node` | `package.json` with a web framework                              | pnpm/Vitest/Prisma-style gates, `agent-browser` verification, i18n, accessibility and server/client rules.         |
| `roblox`   | Rojo project, Rokit/Aftman/Wally, Selene with `std = "roblox"`   | Rokit, Selene, StyLua, `luau-lsp analyze`, Rojo build; Studio MCP play-tests or user play-tests; remote validation, DataStore, receipt and memory rules. |
| `generic`  | Everything else                                                  | An interview, starting from Cargo, Go, Python, .NET, Unity or Godot guesses.                                      |

It proves every gate command by running it before writing it down, asks you about the choices that are yours, and is safe to re-run: it replaces only its own sections. It also writes `.claude/settings.json` (allow rules for the gates, ask rules for publish and live-data commands), makes sure `CLAUDE.md` imports `AGENTS.md`, and creates the pipeline's GitHub labels.

**New conventions need an ADR.** A worker that introduces a convention (a pattern, naming rule, structure, dependency, or boundary later work must follow) lists it in its report. The router then calls the `adr-writer` agent, which checks the code, writes a numbered ADR in the `adr` folder and a line in `## Conventions` pointing at it, and commits both on the same branch. The code reviewer returns `CHANGES REQUIRED` with a `Missing ADR` finding for any convention nobody reported, which also goes to `adr-writer`. The chore worker stops instead of inventing one, and `intake` has conventions recorded before tickets are written.

**Skill gaps are reported, never filled mid-run.** Workers load any installed skill that covers the area they are working in. When none does and they had to work something out from scratch, they report a skill gap; `/work` lists the gaps at the end of the run and `/one-shot` mentions them in its hand-over. Nothing is searched for or installed during a run: you decide, with `/groundwork:find-skills <area>`.

To add a platform, add a profile file with the same sections as the others (`Detect`, `Questions`, `Gates`, `Visual verification`, `Conventions`, `Review checklist`, `Settings`).

## groundwork

Components are namespaced: invoke skills as `/groundwork:<skill>`; agents appear as `groundwork:<agent>`.

| Component         | Kind  | Purpose                                                                                                 |
| ----------------- | ----- | ------------------------------------------------------------------------------------------------------- |
| `init`            | skill | Sets a repo up for its platform: gates, visual verification, conventions, review checklist, settings, labels. |
| `one-shot`        | skill | `/groundwork:one-shot <what you want>`: one request to one PR in one run, in plain language.            |
| `intake`          | skill | `/groundwork:intake <idea>`: grills you, then publishes a spec and/or tickets ready for `/work`.         |
| `to-tickets`      | skill | Splits a plan, conversation or spec issue into routed, natively blocked tickets. Invoked by `intake`.   |
| `to-spec`         | skill | Records a large feature as one spec issue before it is split. Invoked by `intake`.                      |
| `work`            | skill | Runs the `ready-for-agent` queue, or the `#<n>` you name: worktree per issue, routed worker, gates, review, PR or park. `[slots 1-6]` runs several in parallel; `overnight` runs unattended (3 slots by default). |
| `code-reviewer`   | agent | Read-only review of a finished diff; returns PASS, PASS WITH NOTES, or CHANGES REQUIRED.                |
| `adr-writer`      | agent | Writes the ADR and `## Conventions` line for each new convention a worker reports. Sonnet.              |
| `sonnet-worker`   | agent | Default implementation worker.                                                                          |
| `opus-worker`     | agent | `complex` work, and the escalation when a Sonnet attempt fails.                                         |
| `haiku-worker`    | agent | Mechanical `chore` work.                                                                                |
| `opus-ui-worker`  | agent | `ui` work, checked with the repo's visual-verification procedure.                                       |
| `designer`        | skill | `/groundwork:designer [effort] <Figma link>`: builds the whole interface from Figma mockups on Fable.   |
| `designer`        | agent | The Fable agent behind `/groundwork:designer`. Standalone; `/work` never routes to it.                  |
| `agent-browser`   | skill | Browser automation CLI. From [vercel-labs/agent-browser](https://github.com/vercel-labs/agent-browser). |
| `caveman`         | skill | Compressed-output mode. From [JuliusBrussee/caveman](https://github.com/JuliusBrussee/caveman).         |
| `find-skills`     | skill | Discover and install skills. From [vercel-labs/skills](https://github.com/vercel-labs/skills).          |
| `permission-mode` | hook  | Tells `/work` the session's real permission mode, so an overnight run cannot start outside auto mode.   |
| `native-blockers` | hook  | Refuses `gh issue create`/`edit` when the body names a blocker as text instead of a native dependency.  |

### Requirements

- **Git, GitHub issues and `gh`.** The pipeline's tracker is GitHub; `/groundwork:init` helps create the repo, install or upgrade `gh`, and log in. A repo whose issues live elsewhere cannot use `/work`.
- **Any OS.** `/work`'s own commands run in the Bash tool (Git Bash on Windows), so they are the same on Windows, macOS and Linux.
- **`gh` 2.94 or newer**, logged in, on every machine that runs `/work`. Native blockers, sub-issues and `--json blockedBy` arrived in 2.94.
- **`node`** on `PATH`, for the hooks and for the lock `/work` holds while it runs `test-shared`.
- **Optional: [rtk](https://github.com/rtk-ai/rtk)** (Rust Token Killer), which compresses shell output to cut token use. `/groundwork:init` checks for it and offers to install it on Windows, macOS or Linux (Homebrew, winget, the install script, or `cargo`), then to turn on its Claude Code hook. Both change your whole machine, not only the repo, so init asks first. rtk's default build includes a BUSL-1.1 engine; read its license before offering rtk to others as a commercial service.
- The tracker docs from `/mattpocock-skills:setup-matt-pocock-skills` (`docs/agents/issue-tracker.md`, `docs/agents/triage-labels.md`). `/groundwork:init` runs or asks for it.
- **Overnight runs** need the session in auto mode and on Opus or Fable: `/model opus` (or `/model fable` to opt in), then `/groundwork:work overnight` (3 slots; add a number from 1 to 6 to change it). `/work` sets no model itself, so the session model routes the whole run; every run stops on a Sonnet or Haiku session, and an overnight run also stops when auto mode is off. Overnight runs skip `ui` issues in repos whose visual verification needs a person (`Unattended: no`). An attended run with more than one slot states its plan and waits for your OK first.

### The short way

`/groundwork:one-shot <what you want>` is for when you want the result, not the process. It asks at most three quick questions, writes the plan as one issue, builds it slice by slice on one branch with the same workers, checks and reviews it, and opens one pull request with plain steps for trying it. It talks in plain language and never asks you to read code. It builds the whole request, in as many slices as that takes. Use the full flow below when you want to approve tickets, run several things at once, or run overnight.

### A first A/B test of one-shot

One prompt, written the way someone non-technical would write it, went to plain Claude Code and to `/groundwork:one-shot`. Both used Claude Opus 5.5 at high effort, started from the same repository, and had nobody answering questions. A separate Claude session then used each app in a browser, without knowing which arm built it, and checked 53 behaviours.

| Plain Claude Code: [tab-ab-a](https://github.com/AzurWasHere/tab-ab-a) | `/groundwork:one-shot`: [tab-ab-b](https://github.com/AzurWasHere/tab-ab-b) |
| --- | --- |
| ![The app plain Claude Code built](https://raw.githubusercontent.com/AzurWasHere/tab-ab-a/big-test/docs/screenshot.jpg) | ![The app one-shot built](https://raw.githubusercontent.com/AzurWasHere/tab-ab-b/big-test/docs/screenshot.jpg) |

|                       | Plain Claude Code | `/groundwork:one-shot` |
| --------------------- | ----------------- | ---------------------- |
| Judge's checks passed | 53 of 53          | 52 of 53               |
| Time                  | 24 minutes        | 164 minutes            |
| Estimated API cost    | $5.82             | $60.83                 |

Both apps behave correctly. One-shot cost about ten times as much and took about seven times as long. For that it produced a written plan, an interface whose every screen a worker checked in a browser, an ADR for each convention it set, and a reviewed pull request. The judge did not score how the apps look, so compare the screenshots, or clone both and run them. The check one-shot failed: it left no start instructions in the repository.

Each arm ran once, so treat the numbers as a first reading. The prompt, word for word, is in each repository's README.

### From idea to PR

1. `/groundwork:intake <idea>` grills you until the idea is sharp, then picks the path: small work goes straight to `groundwork:to-tickets`; large work first gets a spec issue from `groundwork:to-spec` (labelled `spec`, kept as the record) and is then split into tickets from it. Both wait for your approval before publishing.
2. The tickets come out ready: `ready-for-agent`, native blockers, acceptance criteria, out-of-scope list, and a routing label (`ui`, `chore`, `complex`, or none). No `/triage` pass is needed. Intake ends with the `/groundwork:work` command for the frontier.
3. To split a spec you already have, run `/groundwork:intake split #<n>`.
4. `/groundwork:work` for one issue or a short queue in the daytime, one at a time; `/groundwork:work overnight` to run up to three issues that do not block each other at once, unattended. You can also start `/work` in several sessions on the same repo: each run keeps its own state and worktrees, and on one machine they take turns for `test-shared` and for `ui` issues. Name issues (e.g. `/groundwork:work #42 #57`) to run only those. A blocked issue waits until its blocker's PR merges, so a chain of N dependent issues takes N runs with a human merge between each.

Issues that did not come from groundwork's `to-tickets` (bug reports, playtester reports, anything someone else filed) go through `/mattpocock-skills:triage` instead: it checks the request is not already built, reproduces bugs, writes an agent brief, and sets `ready-for-agent` with a routing label. `/work` treats the body plus that brief as the spec.

`/work` sends any issue without testable acceptance criteria, or with a blocker written only as text, back to `needs-triage`. An issue that arrives without a routing label is classified from its spec and labelled before it is routed. The `native-blockers` hook stops text blockers earlier, when an issue is created or edited.

Issues an agent run has touched carry `in-progress` until their PR merges. Preflight lists every `in-progress` issue it did not claim itself: one still labelled `ready-for-agent` is either being worked by another run or was orphaned by a crashed one; one labelled `in-review` with no open PR had its PR closed without merging. `in-review` marks an issue whose PR awaits your merge, `spec` a spec or parent whose tickets carry the work, and `ready-for-human` only work a person has to do. A human removes `in-progress` (and any leftover `issue/<n>-*` branch) to put it back in the queue. For a `ui` issue whose run crashed, this also frees the `ui` lock that would keep other runs from starting `ui` work.

### Project settings

Plugins cannot carry permission rules, so `/groundwork:init` writes each repo's `.claude/settings.json` from [`settings.base.json`](plugins/groundwork/skills/init/settings.base.json) plus the platform's rules:

- **Allow** the `git` and `gh` commands `/work` and its agents run, and every gate command, for both the Bash and PowerShell tools.
- **Ask** before force-pushes, pushes to `main`, `--no-verify` commits, `git reset --hard`, `git clean`, `gh pr merge`, and the platform's publish and live-data commands (database migrations, Roblox place uploads, Open Cloud calls), even in auto mode. `/work` parks an issue rather than run any of them.
- **Credit no one but you**: `attribution` turns off the `Co-Authored-By` trailer, the "Generated with Claude Code" PR line and the cloud session link. It uses the empty-string form, because older Claude Code versions reject `"attribution": false` and then ignore the whole file. Every groundwork agent that commits or writes a PR body is also told never to credit Claude.
- **Enable** the two plugins the pipeline needs (`groundwork`, `mattpocock-skills`), so teammates are offered them on first open. Init asks before enabling any optional one (`ponytail`, the security-audit plugins) for the whole repo.

Allow rules take effect only after each person trusts the folder. They match commands as written, so `git -C <path> push` is not covered: a rule like `git -C * push *` would also approve `git -C x -c <option> push`, which can run arbitrary commands. `/work`'s `git -C` calls therefore still prompt, or go to the auto-mode classifier. `gh api` stays unlisted because a prefix rule would approve its write methods too.

## mattpocock-skills

The engineering skills the pipeline leans on (`grilling`, `tdd`, `triage`, `domain-modeling`, the tracker setup, and the rest), from [Matt Pocock's skills](https://github.com/mattpocock/skills) (MIT). The marketplace installs them from the fork [AzurWasHere/skills](https://github.com/AzurWasHere/skills), which removes `to-spec` and `to-tickets`: groundwork ships its own modified copies of those two, pinned to upstream commit `72188b2` and invocable by `intake` (see [THIRD_PARTY_NOTICES.md](plugins/groundwork/THIRD_PARTY_NOTICES.md)), and two skills with the same job would conflict. Invoke the rest as `/mattpocock-skills:<skill>`.

Keep the fork current with GitHub's "Sync fork", then pin the new commit (see Pinned sources); if upstream edits the removed skills, keep them deleted and port any worthwhile change into groundwork's copies.

## ponytail

Lazy senior dev mode from [DietrichGebert/ponytail](https://github.com/DietrichGebert/ponytail) (MIT): the smallest change that fully solves the task, plus `ponytail-review` and `ponytail-audit`. Node hooks keep the mode on at session start, at subagent start, and on each prompt, so `node` must be on `PATH`. Its task board writes a local CSV per project to `~/.config/ponytail/band/`; nothing leaves the machine unless someone sets its webhook URL in the plugin's options.

## Security audit plugins

Four plugins from [trailofbits/skills](https://github.com/trailofbits/skills) (CC-BY-SA-4.0) for whole-codebase security audits. Each entry fetches one folder of that repo. Install the ones you need with `claude plugin install <name>@groundwork`.

| Plugin                      | Use it to                                                                                     |
| --------------------------- | --------------------------------------------------------------------------------------------- |
| `audit-context-building`    | Map the codebase function by function first, so the other audits start from real context.    |
| `static-analysis`           | Run Semgrep and CodeQL scans. Needs the `semgrep` and `codeql` CLIs on `PATH`.                |
| `insecure-defaults`         | Find hardcoded credentials, fallback secrets, weak auth defaults, and fail-open security.     |
| `supply-chain-risk-auditor` | Audit the whole lockfile for advisories, abandoned packages, and install-time scripts.        |

## Pinned sources

Every third-party plugin in [`marketplace.json`](.claude-plugin/marketplace.json) is pinned to a commit `sha`, so an install never runs code nobody here has looked at; `ponytail` in particular runs Node hooks on every prompt. Nothing updates on its own. The [Upstream drift](.github/workflows/upstream-drift.yml) workflow runs every Monday (and on demand) and opens or updates one issue listing each pin that is behind and whether the `mattpocock-skills` fork is behind its parent; it closes the issue when all are current.

To take an update: open the compare link from that issue, read the diff, replace the `sha`, run `claude plugin validate .`, and push. Run `bash scripts/upstream-drift.sh` to check by hand (needs `gh` and `node`).

## Changing things

Edit the files under `plugins/groundwork/`, bump `version` in `plugins/groundwork/.claude-plugin/plugin.json`, and run `claude plugin validate .` before pushing.
