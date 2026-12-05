# Crain Walnut Shelling Claude Code plugins

A Claude Code plugin marketplace for Crain repositories, so skills and agents live here instead of in each repo's `.claude/` folder.

## Install

In Claude Code:

```
/plugin marketplace add Crain-Walnut-Shelling/claude-plugins
/plugin install crain-dev@crain-plugins
/plugin install mattpocock-skills@crain-plugins
/plugin install ponytail@crain-plugins
```

Or from a shell:

```bash
claude plugin marketplace add Crain-Walnut-Shelling/claude-plugins
claude plugin install crain-dev@crain-plugins
claude plugin install mattpocock-skills@crain-plugins
claude plugin install ponytail@crain-plugins
```

Pull updates with `/plugin marketplace update crain-plugins`.

## mattpocock-skills

The engineering skills the `/work` pipeline leans on (`tdd`, `triage`, `to-tickets`, `code-review`, `domain-modeling`, and the rest). The marketplace entry points at [mattpocock/skills](https://github.com/mattpocock/skills) (MIT) with no version pinned, so installs and updates take whatever is on upstream's default branch. Invoke them as `/mattpocock-skills:<skill>`.

## ponytail

Lazy senior dev mode from [DietrichGebert/ponytail](https://github.com/DietrichGebert/ponytail) (MIT), also unpinned: the smallest change that fully solves the task, plus `ponytail-review` and `ponytail-audit`. Node hooks keep the mode on at session start, at subagent start, and on each prompt, so `node` must be on `PATH`. Its task board writes a local CSV per project to `~/.config/ponytail/band/`; nothing leaves the machine unless someone sets its webhook URL in the plugin's options.

## Security audit plugins

Four plugins from [trailofbits/skills](https://github.com/trailofbits/skills) (CC-BY-SA-4.0) for whole-codebase security audits. Each entry fetches one folder of that repo, unpinned. Install the ones you need with `claude plugin install <name>@crain-plugins`.

| Plugin                      | Use it to                                                                                     |
| --------------------------- | --------------------------------------------------------------------------------------------- |
| `audit-context-building`    | Map the codebase function by function first, so the other audits start from real context.    |
| `static-analysis`           | Run Semgrep and CodeQL scans. Needs the `semgrep` and `codeql` CLIs on `PATH`.                |
| `insecure-defaults`         | Find hardcoded credentials, fallback secrets, weak auth defaults, and fail-open security.     |
| `supply-chain-risk-auditor` | Audit the whole lockfile for advisories, abandoned packages, and install-time scripts.        |

## crain-dev

Plugin components are namespaced: invoke the skill as `/crain-dev:work` (optionally with a worker effort and one issue number, e.g. `/crain-dev:work high 42`; it refuses work that has no GitHub issue), and agents appear as `crain-dev:<agent>`.

| Component         | Kind  | Purpose                                                                                                 |
| ----------------- | ----- | ------------------------------------------------------------------------------------------------------- |
| `work`            | skill | Runs the `ready-for-agent` issue queue: worktree per issue, routed worker, gates, review, PR or park.   |
| `parallel-work`   | skill | `/work`'s pipeline, several issues at once on a Fable router: the queue, or only the `#<n>` you name.   |
| `code-reviewer`   | agent | Read-only review of a finished diff; returns PASS, PASS WITH NOTES, or CHANGES REQUIRED.                |
| `sonnet-worker`   | agent | Default implementation worker.                                                                          |
| `opus-worker`     | agent | `complex` work, and the escalation when a Sonnet attempt fails.                                         |
| `haiku-worker`    | agent | Mechanical `chore` work.                                                                                |
| `opus-ui-worker`  | agent | `ui` work, verified in a real browser with the `agent-browser` CLI.                                     |
| `designer`        | skill | `/crain-dev:designer [effort] <Figma link>`: builds the whole site from Figma mockups on Fable.         |
| `designer`        | agent | The Fable agent behind `/crain-dev:designer`. Standalone; `/work` never routes to it.                   |
| `agent-browser`   | skill | Browser automation CLI. From [vercel-labs/agent-browser](https://github.com/vercel-labs/agent-browser). |
| `caveman`         | skill | Compressed-output mode. From [JuliusBrussee/caveman](https://github.com/JuliusBrussee/caveman).         |
| `find-skills`     | skill | Discover and install skills. From [vercel-labs/skills](https://github.com/vercel-labs/skills).          |
| `native-blockers` | hook  | Refuses `gh issue create`/`edit` when the body names a blocker as text instead of a native dependency.  |

### Setting up an app repo

`/work` and `/parallel-work` assume the repo has an `AGENTS.md` listing its gates (and, for parallel runs, the names of its non-integration vitest projects), plus `docs/agents/issue-tracker.md` and `docs/agents/triage-labels.md` from `/mattpocock-skills:setup-matt-pocock-skills`. On top of that:

- **`gh` 2.94 or newer** on every machine that runs them. Native blockers, sub-issues and `--json blockedBy` arrived in 2.94; on an older `gh` the first issue stops the batch.
- **Labels.** Preflight stops the batch if a state label is missing, and silently routes everything to the Sonnet worker if the routing labels are. Create them once:

  ```bash
  gh label create in-progress --color FBCA04 --description "Claimed by an agent run; stays until the PR merges"
  ```

  ```bash
  gh label create ai-parked --color B60205 --description "An agent run failed twice; a human decides"
  ```

  ```bash
  gh label create ui --color 1D76DB --description "Routes to the Opus UI worker"
  ```

  ```bash
  gh label create chore --color C5DEF5 --description "Routes to the Haiku worker"
  ```

  ```bash
  gh label create complex --color 5319E7 --description "Routes to the Opus worker"
  ```

- **Routing labels in `docs/agents/triage-labels.md`.** The upstream `/triage` knows only the five state labels, so add a section telling it to apply exactly one of `ui`, `chore`, `complex`, or none (the Sonnet default) to every issue it moves to `ready-for-agent`.
- **Overnight runs** need the session in auto mode and on Fable: `/model fable`, then `/crain-dev:parallel-work`. `/parallel-work` checks both before preflight and stops if either is missing.

### From idea to PR

1. `/mattpocock-skills:grill-me` to pressure-test the idea.
2. `/mattpocock-skills:to-spec` to publish it as one spec issue, or `/mattpocock-skills:to-tickets` to split it into several issues joined by native blockers. When `/to-tickets` splits an existing spec issue, remove `ready-for-agent` from the parent; the children carry the work. (`/work` does this itself if it meets such a parent, marking it `ready-for-human`.)
3. `/mattpocock-skills:triage` on each issue: it posts the agent brief, sets `ready-for-agent`, and applies the routing label.
4. `/crain-dev:work` for one issue or a short queue in the daytime; `/crain-dev:parallel-work` overnight for several issues that do not block each other (name them, e.g. `#42 #57`, to run only those). A blocked issue waits until its blocker's PR merges, so a chain of N dependent issues takes N runs with a human merge between each.

`/to-spec` and `/to-tickets` label their issues `ready-for-agent` themselves, so step 3 is easy to skip. `/work` and `/parallel-work` send any issue without triage's `## Agent Brief` comment, or with a blocker written only as text, back to `needs-triage`. The `native-blockers` hook stops text blockers earlier, when an issue is created or edited.

Issues an agent run has touched carry `in-progress` until their PR merges. Preflight lists every `in-progress` issue it did not claim itself: one still labelled `ready-for-agent` is either being worked by another run or was orphaned by a crashed one; one labelled `ready-for-human` with no open PR had its PR closed without merging. A human removes `in-progress` (and any leftover `issue/<n>-*` branch) to put it back in the queue.

## Shared project settings

Plugins can't carry permission rules, so [`templates/.claude/settings.json`](templates/.claude/settings.json) is the master copy of the `.claude/settings.json` each app repo commits. Copy it to the repo root, replace `REPO_NAME` with the repo's folder name (`farm-webapp` gives `../farm-webapp.worktrees`, `/work`'s worktree root), and commit.

It does three things:

- **Allow** the commands `/work`, its agents, and Auto-fix run: the gates and their `pnpm exec` tools, `git` add/commit/push/worktree, the `gh` issue, PR, and CI-run commands, and `agent-browser`. Each rule exists for both the Bash and PowerShell tools.
- **Ask** before force-pushes, pushes to `main`, `--no-verify` commits, `git reset --hard`, `git clean`, `gh pr merge`, and Prisma migrations, even in auto mode.
- **Enable** every plugin in this marketplace, so teammates are offered them on first open. All but `crain-dev` come from GitHub, so each person still installs them once.

Allow rules take effect only after each person trusts the folder. They match commands as written, so `git -C <path> push` is not covered: a rule like `git -C * push *` would also approve `git -C x -c <option> push`, which can run arbitrary commands, and Claude Code warns about it at startup. `/work`'s `git -C` calls therefore still prompt, or go to the auto-mode classifier. `gh api` stays unlisted because a prefix rule would approve its write methods too.

## Changing things

Edit the files under `plugins/crain-dev/`, bump `version` in `plugins/crain-dev/.claude-plugin/plugin.json`, and run `claude plugin validate .` before pushing.
