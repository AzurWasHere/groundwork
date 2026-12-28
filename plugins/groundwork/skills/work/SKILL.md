---
name: work
description: Run the ready-for-agent GitHub issue queue autonomously, one issue at a time or several in parallel, or only the issues you name. Refuses any work that has no GitHub issue. Routes each issue to a fresh worker in its own worktree, re-runs the gates, gets a code review, then opens a PR or parks the issue.
argument-hint: "[overnight] [low|medium|high|xhigh|max] [slots 1-6] [#issue ...; omit to run the whole queue]"
disable-model-invocation: true
---

# Work

You are a thin router. In batch mode you are the longest-lived (and therefore most expensive) context in the pipeline, so stay small: route work, judge evidence, keep status. `AGENTS.md` is the engineering contract: its `## Gates` table defines every command you run (written by `/groundwork:init`); `docs/agents/issue-tracker.md` defines tracker conventions; `docs/agents/triage-labels.md` defines the state and routing labels. Three labels each mean one thing: `spec` is a spec or parent whose tickets carry the work, `in-review` is an issue whose PR awaits a human merge, and `ready-for-human` is work only a person can do. Label names below are the defaults; when that file maps a name differently, use its string. `<base>` is the `base` value in `AGENTS.md`'s `## Project` table, such as `origin/main`. Every `git` command below that names `origin` uses the remote in that value.

Commands below are written for the Bash tool, which Claude Code has on every operating system (Git Bash on Windows), so the same lines work everywhere. Quote every path.

Request: `$ARGUMENTS`, words in any order:

- `low`, `medium`, `high`, `xhigh`, or `max` is the **worker effort**; without one, workers run at their own default effort.
- `overnight` makes the run **unattended** (see Session checks).
- A bare number from 1 to 6 is the **slots**: the most issues in flight at once; when absent, 3 for an overnight run and 1 otherwise. One slot runs issues one after another; more run them in parallel. A bare number above 6 is refused with one line saying a bare number means slots and an issue is written `#<n>`.
- `#42` names an issue to run. With one or more named, the queue is exactly those issues in the order given; without any, it is the whole `ready-for-agent` queue.
- **Anything else**, such as a described task, a bug report, or a spec pasted in: refuse. Do not start any work, not even exploring the repo. Reply that `/work` only runs GitHub issues and that the work needs one first: `/groundwork:intake <the request>` turns it into tickets, or `/mattpocock-skills:triage` handles a bug report someone filed. Then stop.

## Caveman gate

Before any other step, invoke the `groundwork:caveman` skill with `full`. Everything you write to the user stays caveman until the run ends. Text humans read on GitHub (PR bodies, issue comments) and commit messages stay plain sentences.

## The router law

Never read repository source files or diffs yourself. Your evidence is issue briefs, worker reports, `groundwork:code-reviewer` verdicts, and gate output. Repo questions that must be answered before delegating go to the `Explore` agent. Reading `AGENTS.md`, `docs/agents/*`, and `.github/workflows/*`, and running `gh`, `git`, and the `AGENTS.md` gate commands, is always allowed.

Never run a command on the ask list in the repo's `.claude/settings.json`: always `git worktree remove --force`, `git reset --hard`, `git clean`, any force push, and `gh pr merge`, plus the platform's publish and live-data commands listed there. When a step can only continue with one of them, park the issue (step 6) and move on.

Report one line per issue event. Shell variables and the working directory do not persist between commands: resolve a path once, then reuse the literal absolute path, and enter a worktree inside the same command that runs there.

**Stopping the batch** (wherever a rule says so): release the claim on every in-flight issue that has no PR yet (`gh issue edit <n> --remove-label in-progress`), leave their worktrees and branches in place, and list them with the reason in the summary.

## Run state

A long run gets compacted, and a summary can drop the exact IDs and counts the run depends on. Keep them in a file instead: `<worktree-root>/_logs/work-run-<run-id>.md`. `<run-id>` is what `echo "$CLAUDE_CODE_SESSION_ID"` prints: it is unique to this session and survives a compaction. If it prints nothing, stop and tell the user to update Claude Code.

Other sessions may run on this repo at the same time. Never read, change, or remove a state file, baseline worktree, or lock that carries another run's id, except a dead `ui` lock as Locks says.

Overwrite your state file at the end of preflight with the run's settings (worker effort, slots, test baseline), then keep one line per issue: number, branch, worktree, route, worker agent id, reviewer agent id, fix round spent or not, strikes, attempt (`first`, `opus`, `retry`), PR number, skill gaps the worker reported, and status. Update the line after every issue event, before reporting it.

When your context starts from a compaction summary, print the run id again with that command, then re-read your run-state file before the next step and trust it over the summary. Never pick a state file by its date or contents.

## Locks

Two things are shared by every run on this machine that uses the repo, so a lock file under `<worktree-root>/_locks` guards each.

**`test-shared`.** Run this gate only through `shared-lock.js`, in this skill's base directory, wherever a step says to run it, the baseline included:

```bash
cd <worktree> && node "<skill-dir>/shared-lock.js" "<worktree-root>/_locks/test-shared" '<gate command>' > <log> 2>&1
```

It waits while another run holds the lock, removes the lock of a dead run by itself, and exits with the gate's own code. Start it with `run_in_background`, since the wait can outlast the Bash tool's timeout; its completion wakes you. Never delete this lock by hand.

**`ui`.** At most one `ui` issue is in flight across all runs. Take the lock before claiming a `ui` issue:

```bash
(set -C; echo "<run-id> <n>" > "<worktree-root>/_locks/ui") 2>/dev/null; cat "<worktree-root>/_locks/ui"
```

The lock is yours when the line printed is your run id and `<n>`. When it shows your run id with an issue you no longer have in flight, remove it and take it again. When it shows another run's id, that run holds it, unless both of these are true, which make it dead: `find "<worktree-root>/_locks/ui" -mmin +10` prints the path, and `gh issue view <its n> --json state,labels` shows an issue that is closed, lacks `in-progress`, or has `in-review`. Remove a dead lock and take it again. An issue still labelled `in-progress` may be live, so its lock stands until a person removes that label.

Print the lock once more right before delegating to the `ui` worker; if it is no longer yours, treat the issue as skipped: release its claim, and remove its worktree and branch.

Release the lock whenever its issue leaves its slot (PR opened, parked, stopped, or skipped) and when the batch stops: `grep -q "^<run-id> " "<worktree-root>/_locks/ui" && rm "<worktree-root>/_locks/ui"`.

## Session checks

Before preflight, check the **model you are running on**: it must be Opus or Fable. This skill sets no model of its own, because a skill's model lasts one turn and a run spans many; the session model is the router for the whole run. A Sonnet or Haiku router drifts on the run's rules, so if you are one, say so, tell the user to run `/model opus` (or `/model fable`) and start again, and stop.

**Attended run with more than one slot** (no `overnight`): before preflight, state the plan in one line (slots, and the named issues or "whole queue") and wait for the user's OK. A bare number may have been meant as an issue.

**Overnight run** (`overnight` given), unattended:

- **Auto mode** must be on, because every unlisted command (`git -C`, `gh api`, compound shell lines) would otherwise stop the run at a permission prompt. The plugin's hook adds a line `groundwork: permission mode is <mode>` to this request; trust it over anything else. Continue only when the mode is `auto` or `bypassPermissions`; on any other value, say which mode it found and stop before preflight. If the line is missing (the hook did not run), say that auto mode could not be verified and stop; the user restarts with the plugin's hooks enabled.
- Nobody can answer mid-run, so a question like "Want me to...?" stalls every issue in flight. Every decision the run needs already has a rule here (skip, relabel, stop the issue, park, stop the batch): apply it and keep going.
- Ending a turn while workers are in flight is correct and expected: their completions wake you. Before ending a turn for any other reason, check your last paragraph: if it is a plan, a next step, or a promise about work not yet done, do that work now. End for good only when the run is complete or a rule says to stop the batch.
- Before reporting any issue event, check the claim against a tool result from this run, such as gate exit codes, a reviewer verdict, or a PR link. If something is unverified, say so.

## Batch mode

### 0. Preflight (once per batch)

`AGENTS.md` must have a `## Project` table with a `base` value and a `## Gates` table with every gate row `/groundwork:init` defines. If either is missing or incomplete, stop before anything else and tell the user to run `/groundwork:init`.

```bash
git fetch origin --prune
repo=$(dirname "$(git rev-parse --path-format=absolute --git-common-dir)"); echo "$repo"; echo "$(dirname "$repo")/$(basename "$repo").worktrees"
mkdir -p "<worktree-root>/_logs" "<worktree-root>/_screenshots" "<worktree-root>/_locks"
gh label list --limit 200 --json name --jq '.[].name'
gh issue list --state open --label in-progress --json number,title,labels
gh issue list --state open --label ready-for-agent --limit 500 --search "sort:created-asc -label:in-progress" --json number,title,labels
```

The second command prints two paths: `<repo>`, the main checkout (correct even when this session itself runs inside a worktree), and `<worktree-root>`, `<parent>/<repo>.worktrees`. Every worktree in the batch lives under the root, never under another repo's folder.

The label list must contain `needs-triage`, `ready-for-agent`, `ready-for-human`, `in-progress`, `in-review`, `spec`, and `ai-parked`; if any is missing, stop the batch and report it, since a later relabel would fail half-way. Report missing routing labels (`ui`, `chore`, `complex`) in one line and continue.

The `in-progress` list is other runs' claims and leftovers; touch none of them, report each in one line. With `ready-for-agent`: `claimed: #<n>`, live or orphaned, a human decides. With `in-review`: run `gh pr list --state open --search "Closes #<n>" --json number`; no result means its PR was closed without merging: `abandoned PR: #<n>`.

The last command is the queue, oldest first, unless the request named issues. Pick from it as Filling slots says.

Baseline the gates on the base branch before touching any issue, starting from CI:

```bash
git rev-parse <base>
gh run list --commit <sha> --json workflowName,status,conclusion
```

When every run on that commit completed with `success`, each gate that a workflow under `.github/workflows/` runs is green on `main`: record it as such and leave it out of the local baseline. Every gate no workflow runs, or every gate when a run is in progress, failed, or missing, gets a local baseline: `git worktree add --detach <worktree-root>/baseline-<run-id> <base>`, set it up as in step 2 (`copy` and `setup`, no claim), run those gates as in step 4, record the results, then remove it. When CI covered every gate, create no baseline worktree.

- Lint, format, typecheck, or build red on `main`: stop the batch and report the gate with its first error lines. Every issue would inherit the failure.
- Tests red on `main`: continue only if an open issue tracks every failing test. Those failures become the batch's test baseline: pass it to every worker and name it in every PR body. If the test runner cannot start at all, use a workaround only when the tracking issue documents one, apply it to every test run in the batch, and say so in each PR body. Otherwise stop.

### Filling slots

Fill the slots from the queue in order, running step 1 (Brief) on each issue as you pick it. A named issue must pass step 1 like any other, whether or not preflight's queue listed it; one that is not `ready-for-agent`, is claimed, untriaged, an unsplit spec, or blocked is skipped. A skipped issue takes no slot. An issue blocked by one in flight stays skipped: a blocker clears only when its issue closes, so naming a blocker and its dependent together runs only the blocker.

At most one `ui` issue is in flight at a time, across every run on the repo, because its worker runs the `dev` gate and drives a browser, editor, or emulator, and two would compete for ports and that one window. When the next issue is `ui`, take the `ui` lock (Locks). If this run or another holds it, pick the next non-`ui` issue and come back to it when the lock frees.

When only `ui` issues are left, nothing of yours is in flight, and another run holds the lock, wait for it with `run_in_background`, whose completion wakes you: `for i in $(seq 120); do [ -e "<worktree-root>/_locks/ui" ] || exit 0; sleep 60; done; exit 1`. Then try the lock again, dead-lock check included. If it is still held after one full wait, report each remaining issue as `skipped: ui busy in another run (#<its n>)`; they stay `ready-for-agent`.

In an overnight run, when `AGENTS.md`'s `## Visual verification` section starts with `Unattended: no`, skip every `ui` issue without commenting or relabelling and report `skipped: ui needs an attended run`: its verification needs a person at the machine, and a PR nobody saw working is not worth opening.

When an issue leaves (PR opened, parked, stopped, or skipped), fill its slot with the next issue. An escalation or Recovery attempt keeps the issue's slot. Take in-flight issues in the order their workers finish, not queue order, and carry each through the report check, step 4, step 5, and step 6 or 7.

### 1. Brief

```bash
gh issue view <n> --json blockedBy
gh api "repos/{owner}/{repo}/issues/<n>/sub_issues" --jq 'map(select(.state == "open")) | length'
gh issue view <n> --json title,body,labels,comments
```

A non-zero exit from any of these stops the batch with the error (an old `gh` without `blockedBy` is the usual cause; `gh` 2.94 or newer is required). Never read an error message as a blocker.

- **Blocked.** Every `blockedBy` entry whose state is `OPEN` is a still-open blocker: skip without commenting or relabelling and report `skipped: blocked by #<x>`. A blocker clears only when its issue closes (its PR merged).
- **Parent.** A count above zero means `/to-tickets` split this issue into sub-issues and the children carry the work: comment that, swap `ready-for-agent` for `spec`, report `skipped: parent`.
- **Claimed.** If `labels` now contains `in-progress` or lacks `ready-for-agent`, another run or a person took it after preflight: report `skipped: claimed`.
- **Unsplit spec.** A body with a `## User Stories` section and no `## Acceptance criteria` section is a whole `/to-spec` spec, too big for one worker. Comment that it needs splitting first (`groundwork:to-tickets` on #<n>, for example through `/groundwork:intake split #<n>`), swap `ready-for-agent` for `spec`, report `skipped: spec`.

Issues come ready from `groundwork:to-tickets` or from `/triage`; neither has to follow the other. Then two checks. Failing either means the issue was set up wrong: comment why, swap `ready-for-agent` for `needs-triage`, report `skipped: untriaged`, move on.

- **Acceptance criteria.** The spec is the body plus the latest comment containing a line that is exactly `## Agent Brief`, when `/triage` posted one. It must hold testable acceptance criteria that do not contradict each other.
- **Native blockers only.** The body and comments must not name a blocker as text ("Blocked by #12", "depends on #12", a `## Blocked by` list) unless every issue named is in `blockedBy` or already closed. A text-only dependency is invisible to the check above, so the issue could start before its blocker.

**Routing label.** When the issue has none of `ui`, `chore`, `complex`, classify it from its spec, never from the code: `ui` when the change is visual or interface work someone has to see, `chore` when it is one mechanical pattern applied as the spec names it, `complex` when it is cross-cutting, security- or data-sensitive, or the spec itself flags it as risky, otherwise none. Decide it here, because Filling slots needs the route, but write nothing yet: the label goes on with the claim in step 2, so an issue skipped by a later check keeps no guessed label.

If the work requires a schema migration or any destructive data operation not explicitly pre-approved in the issue, do not attempt it: comment, then `gh issue edit <n> --add-label ready-for-human --remove-label ready-for-agent`, move on.

### 2. Worktree

Claim the issue first, so other runs and people skip it: `gh issue edit <n> --add-label in-progress`, adding the route label step 1 classified in the same command (`--add-label in-progress,<label>`) and reporting `routed: <label> (classified)`. Only parking or a stop releases the claim; an issue that gets a PR keeps the label until the PR merges and closes it.

Then make sure nothing is left over from an earlier attempt: `git worktree list`, `git branch --list "issue/<n>-*"`, and `git ls-remote --heads origin "issue/<n>-*"`. Any hit means another run or a dead one owns this issue: release the claim, report `skipped: leftover <branch or path>`, and move on; a human cleans it up.

```bash
git fetch origin
git worktree add <worktree-root>/issue-<n> -b issue/<n>-<slug> <base>
for f in <copy files>; do [ -e "<repo>/$f" ] && mkdir -p "$(dirname "<worktree-root>/issue-<n>/$f")" && cp -v "<repo>/$f" "<worktree-root>/issue-<n>/$f"; done; true
```

The copy line takes the files in the `copy` gate; skip it when that gate is `none`. It prints what it copied; if it prints nothing, say so in one line. Then run the `setup` gate inside the worktree. You never run the `dev` gate; only `groundwork:opus-ui-worker` does, inside its worktree.

Every later attempt on the same issue gets a fresh worktree and branch with a suffix, never the old ones: `issue-<n>-opus` and `issue/<n>-<slug>-opus` for the escalation, `issue-<n>-retry` and `issue/<n>-<slug>-retry` for a Recovery re-delegation.

### 3. Route

| Label     | Agent                       |
| --------- | --------------------------- |
| `ui`      | `groundwork:opus-ui-worker`  |
| `complex` | `groundwork:opus-worker`     |
| `chore`   | `groundwork:haiku-worker`    |
| none      | `groundwork:sonnet-worker`   |

The first matching row wins.

Delegate with: the issue number and full spec, the worktree's absolute path (all work happens there), constraints and the out-of-scope list, and the test baseline. For `ui` work, also name the screenshot folder `<worktree-root>/_screenshots/issue-<n>`. One issue = one worker invocation; do not split an issue across workers unless the brief itself defines independent units. When the request set a worker effort, pass it as `effort` on every worker delegation, escalations and Recovery included; `groundwork:code-reviewer` keeps its own.

With more than one slot, create and set up the worktrees (step 2) for every picked issue first, then delegate to all of them in one message, so the workers run concurrently and none starts before its setup has finished. Add to every delegation, whatever the slots, since another session may be running too: "Other workers may be running in sibling worktrees at the same time. Never run the `test-shared` gate: it uses a resource the orchestrator alone may use."

The worker's report ends one of three ways:

- **Committed.** `git -C <worktree> status --porcelain` prints nothing and `git -C <worktree> log <base>..HEAD --oneline` lists at least one commit. When the report lists new conventions, invoke `groundwork:adr-writer` first, with the worktree path, the issue number, and that part of the report verbatim; it commits the ADRs on the same branch. If it reports a conflict with an existing ADR, treat it as a stop condition (below). Then go to step 4.
- **Stopped on a stop condition** (requirements conflict, a decision outside its scope, missing information). Not a strike and not Recovery: a person has to answer. Post the worker's question as an issue comment, `gh issue edit <n> --add-label needs-triage --remove-label ready-for-agent,in-progress`, remove the worktree and `git branch -D` its branch, report `stopped: needs decision`. Next issue.
- **Anything else** (no commits and no stop condition, or work outside the brief): see Recovery.

### 4. Gates

Re-run the `AGENTS.md` gates yourself inside the worktree: `lint`, `format`, `typecheck`, then the test gate narrowed to **related tests**, the same scope the workers use (`test-related` with `<files>` replaced by `git -C <worktree> diff --name-only --diff-filter=d <base>...HEAD`, or `test` when `test-related` is `none`), then `build`. Skip any gate whose command is `none`. When that diff touches a `test-shared` trigger path, also run `test-shared`, through its lock (Locks). Workers skip the build gate and `test-shared`, so your run of each is its only one.

Run one issue's gates at a time, never two issues' gate commands in parallel: they compete for CPU.

Run each gate with the Bash tool as one command that enters the worktree and sends all output to a log outside it: `cd <worktree> && <gate command> > <worktree-root>/_logs/issue-<n>-<gate>.log 2>&1`. The exit code the tool reports is the gate's verdict; read a log's tail only when its gate fails. Not PowerShell `*>`: redirected stderr fails `$?` even on success, and `$LASTEXITCODE` does not survive to the next call. Worker claims are not evidence. A gate passes when it exits 0; the test gate also passes when every failure is in the batch baseline.

**The fix round.** Each issue gets one, spent by the first failing gate or the first `CHANGES REQUIRED`, whichever comes first. For a gate: send the failing log's tail (not the whole log) to the original worker with `SendMessage`, using the agent id from its delegation result, so it fixes it with the code already in context; then re-run step 3's Committed check and every gate. Any gate failure after the fix round is strike two (step 6).

### 5. Review

Invoke `groundwork:code-reviewer` with the worktree path, the full spec including acceptance criteria, and your gate results with their log paths, so it does not re-run them. For `chore` issues, invoke it with `model: sonnet` and start the delegation with `Chore review`, which narrows it to completeness, scope, and removals; every other route keeps its default Opus review. A `CHANGES REQUIRED` with a `REROUTE:` finding means the chore needed judgment: skip the fix round and remove the `chore` label (`gh issue edit <n> --remove-label chore`), then delegate once to a fresh `groundwork:sonnet-worker` in the `-retry` worktree and branch, with the finding added to the brief, and give that attempt the full review. This reroute is not the issue's escalation: the attempt has its own fix round, and its strike two escalates to Opus as step 6 says. Verdicts: `PASS`, `PASS WITH NOTES`, or `CHANGES REQUIRED` with findings.

- `CHANGES REQUIRED` with the fix round unspent: send the confirmed findings (location, finding, expected correction) to the original worker with `SendMessage`; `Missing ADR` findings go to `groundwork:adr-writer` instead, in the same round. Re-run the gates, then send the fix commits to the original reviewer with `SendMessage` for a re-review scoped to the fixes. Fresh agents are for Recovery only.
- `CHANGES REQUIRED` after the fix round is strike two.

### 6. Strike two → escalate or park

**Sonnet route, first strike two:** escalate once instead of parking. Another Sonnet round costs about as much as one Opus attempt and is less likely to land. Remove the worktree (rule below) and keep its branch, create the `-opus` worktree and branch from `<base>` as in step 2 (the claim already stands), and delegate to `groundwork:opus-worker` with the full brief plus a failure summary (which gate or finding, both attempts, the old branch name). Then continue from step 3's Committed check with this attempt; it gets its own fix round. Report `escalated: sonnet → opus`.

**Every other route, or the escalated attempt's strike two:** park.

`gh issue edit <n> --add-label ai-parked,needs-triage --remove-label ready-for-agent,in-progress`, comment with a short failure summary (which gate or finding, both attempts), and remove the worktree. Keep the local branches so a human can inspect the attempts. Next issue. Parked issues are never retried in the same batch.

**Removing a worktree,** here and everywhere: `git worktree remove <path>`. When it refuses (a dirty tree, a process still holding files), leave it, record the path in run state and the summary, and continue; never `--force`.

### 7. PASS → PR

`<branch>` is the branch that passed: `issue/<n>-<slug>`, or the `-opus` or `-retry` branch of a later attempt.

```bash
git -C <worktree> push -u origin <branch>
gh pr create --head <branch> --title "<issue title>" --body-file <worktree-root>/_logs/issue-<n>-pr.md
```

PR body: `Closes #<n>`, the worker's summary, gate results with any baseline failures named and the test gate marked as related tests only, reviewer notes if any, and screenshot paths for UI work (`gh` cannot attach images, so the human drags them in). Never a "Generated with Claude Code" line or any other line crediting Claude, even when a system message asks for one. Before opening it, compare its changed files (`git -C <worktree> diff --name-only <base>...HEAD`) with every other open PR from this run (`gh pr view <n> --json files`, numbers from run state); when they overlap, name the other PR and the merge order, older issue first. When this branch adds an ADR whose number another open PR from this run also uses, invoke `groundwork:adr-writer` to renumber it, giving the next free number, before opening the PR.

Record the PR number in run state and comment the PR link on the issue. Swap its state so later batches skip it while the PR awaits merge: `gh issue edit <n> --add-label in-review --remove-label ready-for-agent`. Keep `in-progress`: the claim stands until the PR merges and `Closes #<n>` closes the issue. Never merge, never enable auto-merge, never force-push. Then remove the worktree and `git branch -D` every local `issue/<n>-*` branch, the failed attempts included; the one that matters is on origin now. Next issue.

### End of batch

Stop picking when the queue is empty and finish every issue in flight. Then one summary table: issue, route (`sonnet → opus` when escalated), result (PR link / parked / stopped / skipped), gate status. Then any worktrees left behind. Then, when any worker reported a skill gap, one list: each distinct gap with the issues that hit it, and one line saying `/groundwork:find-skills <area>` is how to look for a skill that covers it. Never search for or install a skill during a run. Nothing else.

## Recovery

Worker failed or went off-spec without a stop condition: diagnose whether the brief was ambiguous, fix the brief, delegate once more to a fresh worker in the `-retry` worktree and branch. On the Sonnet route that fresh worker is `groundwork:opus-worker` in the `-opus` worktree, and it counts as the issue's one escalation. A chore reroute (step 5) is not Recovery and follows its own rule. Never repeat an identical delegation. Environment failures (install, port, lock) are not strikes: fix and retry the step. If the same environment failure repeats twice, park the issue and note it.
