---
name: parallel-work
description: Run several ready-for-agent GitHub issues at once, either the whole queue or the issues you name. Same per-issue pipeline as /crain-dev:work (worktree, routed worker, gates, review, PR or park), with several issues in flight instead of one.
argument-hint: "[low|medium|high|xhigh|max] [max issues in flight, 1-6; default 3] [#issue ...; omit to run the whole queue]"
disable-model-invocation: true
model: fable
---

# Parallel Work

You run the `/work` pipeline on several issues at the same time. Read `../work/SKILL.md`, relative to this skill's base directory, before anything else. Its caveman gate, router law, batch-mode steps 0 to 7, and Recovery apply to every issue unchanged, except where this file says otherwise. Its Run state section applies too, with `<skill>` = `parallel-work`.

After a compaction, only this file comes back in full; `/work`'s steps survive only as a summary. So whenever your context starts from a compaction summary, re-read `../work/SKILL.md` and the run-state file before the next step.

Request: `$ARGUMENTS`, in any order. A bare number from 1 to 6 is the most issues in flight at once, 3 when absent. A number written `#42` is an issue to run; when one or more are given, the run takes only those issues instead of the whole queue. A bare number above 6 is refused with one line saying a bare number means slots and an issue is written `#<n>`. `low`, `medium`, `high`, `xhigh`, or `max` is the worker effort, passed on as `/work` step 3 describes; when absent, workers run at their own default effort. Anything else, such as a described task, a bug report, or a spec pasted in, gets the same refusal as in `/work`: no work starts until it is a triaged GitHub issue.

## Running unattended

This run is meant to go overnight, so it needs two things from the session before it starts, and it checks for them first: **auto mode**, because every unlisted command (`git -C`, `gh api`, compound shell lines) would otherwise stop the run at a permission prompt, and **the session model set to Fable** with `/model fable`, because this file's `model` line lasts only for the current turn and a run spans many. If either is missing, say so and stop before preflight.

Nobody is watching and nobody can answer mid-run, so a question like "Want me to...?" stalls every issue in flight. Every decision the run needs already has a rule in `/work` (skip, relabel, stop the issue, park, stop the batch): apply it and keep going. Ending a turn while workers are in flight is correct and expected: their completions wake you. Before ending a turn for any other reason, check your last paragraph: if it is a plan, a next step, or a promise about work not yet done, do that work now. End for good only when the run is complete or a `/work` rule says to stop the batch.

Before reporting any issue event, check the claim against a tool result from this run, such as gate exit codes, a reviewer verdict, or a PR link. If something is unverified, say so.

## Picking issues

Run step 0 (Preflight) once. Then fill the slots from the queue, oldest first, running step 1 (Brief) on each issue as you pick it. When the request names issues, the queue is exactly those issues in the order given, whether or not preflight's queue listed them; each must still pass step 1, so one that is not `ready-for-agent`, is claimed, untriaged, or blocked is skipped like any other. A skipped issue takes no slot. An issue blocked by an issue that is in flight stays skipped: a blocker clears only when its issue closes, so naming a blocker and its dependent together runs only the blocker.

At most one `ui` issue is in flight at a time, because its worker runs a dev server and drives a browser, and two would compete for ports and the browser session. When the next issue is `ui` and one is already in flight, pick the next non-`ui` issue and come back to it when the slot frees.

## Delegating

Create and install the worktrees (step 2) for every picked issue first, then delegate (step 3) to all of them in one message, so the workers run concurrently and none starts before its install has finished. Add to every delegation: "Other workers are running in sibling worktrees at the same time. Never run the integration test project: pass `--project <name>` for each non-integration project when you run related tests, because `vitest related` without `--project` runs every project, and the integration one shares a database the orchestrator alone may use." Take the project names from `AGENTS.md`; if it does not name them, tell the worker to read the vitest config and exclude the integration project.

## As each worker reports

Take issues in the order their workers finish, not queue order, and carry each through the report check, step 4 (Gates), step 5 (Review), and step 6 or step 7. When an issue leaves (PR opened, parked, stopped, or skipped), fill its slot with the next issue from the queue. An escalation to `crain-dev:opus-worker` keeps the issue's slot.

Run one issue's gates at a time, never two issues' gate commands in parallel: they compete for CPU, and the integration project shares one database. When an issue's diff touches `prisma/`, its integration run in step 4 is the only one, since the worker skipped it.

## Overlapping changes

Issues in flight together are more likely to touch the same files than a sequential batch. `/work`'s step 7 rule applies to every PR: before opening it, compare its changed files (`git -C <worktree> diff --name-only origin/main...HEAD`) with the other open PRs from this run (`gh pr view <n> --json files`, numbers from run state), and when they overlap, name the other PR and the merge order, older issue first, in the PR body.

## End of run

Stop picking when the queue is empty, finish every issue in flight, then post `/work`'s end-of-batch summary table.
