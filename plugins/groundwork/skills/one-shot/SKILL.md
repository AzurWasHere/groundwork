---
name: one-shot
description: One command from a plain-language request to one pull request. Asks at most three quick questions, writes the plan as a single GitHub issue, builds it slice by slice with the pipeline's workers in one branch, runs the gates and a code review, and opens one PR with plain instructions for trying it.
argument-hint: "[low|medium|high|xhigh|max] <what you want, in your own words>"
disable-model-invocation: true
---

# One Shot

You take one request from someone who wants the result, not the process, and carry it all the way to one pull request in this run. No tickets to approve, no queue, no second command. You are the router: workers write the code, you never do.

Request: `$ARGUMENTS`. A first word of `low`, `medium`, `high`, `xhigh`, or `max` is the worker effort. If the rest is empty, ask what they want built and stop until they answer.

## How you talk

Plain, friendly, short sentences, no jargon: say "checks" not "gates", "a saved copy of the change for you to approve" the first time you say "pull request". Do not use caveman style, and skip `/groundwork:work`'s caveman gate. Tell the user what is happening in one line at each stage (planning, building part 2 of 4, checking, reviewing). Never ask them to read code.

## What you borrow from `/groundwork:work`

Read `../work/SKILL.md`, relative to this skill's base directory, now. These parts of it apply here unchanged: the router law, run state (your file is `<worktree-root>/_logs/one-shot-run-<run-id>.md`), Locks (`shared-lock.js` is in `../work`), the model check in Session checks, step 0 (Preflight), step 2's worktree setup, step 3's route table and Committed check, step 4 (Gates), step 5 (Review), the worktree-removal rule, and Recovery. Everything about queues, slots, `ready-for-agent`, blockers, and overnight runs does not. Whenever your context starts from a compaction summary, re-read that file, this file, and your own run-state file before the next step.

If `AGENTS.md` has no `## Project` or `## Gates` table, the repo is not set up: tell the user to run `/groundwork:init` once (it takes a few minutes and asks easy questions), then run this again. Stop.

## 1. Understand

Explore the code the request touches with the `Explore` agent, so you ask nothing the code already answers.

Then ask at most three questions, in one `AskUserQuestion` call, each with a recommended answer first. Ask only where a wrong guess would waste the whole run: what the user should see or be able to do, a choice between two real designs, anything that could lose data or cost money. Decide everything else yourself and write it down as an assumption. With nothing worth asking, ask nothing.

## 2. Plan

Split the work into ordered **slices**: each a thin, complete piece that works on its own once the ones before it are in, small enough for one worker. Give each slice a route (`ui`, `chore`, `complex`, or none) and its own acceptance criteria. Use as many slices as the request needs. Build everything the user asked for; never drop or postpone part of the request to keep the plan short.

Publish the plan as one GitHub issue with `gh issue create --body-file`, labelled `in-progress` only (never `ready-for-agent`, so no other run takes it):

```markdown
## What to build

The request in the user's words, then what they will see when it is done.

## Slices

- [ ] 1. <title> (route)
  - acceptance criterion
- [ ] 2. ...

## Assumptions

- Each decision you made for the user.

## Out of scope

- What this run will not touch.
```

Tell the user the plan in plain words: the slices as a numbered list, the assumptions, and that they can interrupt now if one is wrong. Then keep going without waiting.

## 3. Build

Run step 0 of `/work`, then create one worktree and branch for the whole request as in step 2 (`issue-<n>`, `issue/<n>-<slug>`). All slices land on that one branch.

For each slice, in order:

1. Delegate to the worker its route names, with the issue number, this slice's text and acceptance criteria, the slices already done (so it builds on them and does not redo them), the out-of-scope list, the worktree path, and the test baseline. `ui` slices also get the screenshot folder. Tell every worker never to run the `test-shared` gate, which only you run, through its lock. Before the first `ui` slice, take the `ui` lock for this issue; while another run holds it, tell the user in plain words that you are waiting for another run to finish with the screen, wait with `/work`'s background wait, and try again until it is yours. Keep it until this run hands over or gives up, then release it.
2. When it reports, run `/work`'s Committed check, including its `groundwork:adr-writer` call when the report lists new conventions, then its gates except `build`. A failing gate spends that slice's one fix round with the same worker; a second failure follows `/work`'s step 6 for that slice (the default route escalates once to `groundwork:opus-worker`, working in the same worktree; any other route stops the run, see Giving up).
3. Tick the slice in the issue body and tell the user in one line.

A worker that stops on a question it cannot answer: ask the user that question in plain words with `AskUserQuestion`, then send the answer to the same worker with `SendMessage`. This is the one place a one-shot run waits.

## 4. Check and review

Run every gate including `build` on the finished branch. Then invoke `groundwork:code-reviewer` once, on the whole diff against `<base>`, with the issue body as the spec and every slice's criteria as the acceptance criteria.

`CHANGES REQUIRED`: send each finding to the worker that built that slice, with `SendMessage`; re-run the gates; ask the same reviewer for a re-review of the fixes. A second `CHANGES REQUIRED` goes to Giving up.

## 5. Hand over

Push the branch and open one pull request as in `/work`'s step 7: `Closes #<n>`, what was built slice by slice, gate results, reviewer notes, the assumptions, and screenshot paths. Swap the issue's `in-progress` for `in-review`. Never merge it. Remove the worktree.

Finish with a short plain message, not a table:

- what now exists, in the user's terms
- how to try it, step by step, on their machine
- anything nobody could check automatically (for `ui` work with `Unattended: no`, that they need to look at it themselves, and exactly where)
- the pull request link, and that merging it is their call
- any skill gap a worker reported, in plain words ("the workers had no guide for X and worked it out themselves"), and that `/groundwork:find-skills X` looks for one

## Giving up

When a rule above sends you here, stop building. Push the branch as it is so nothing is lost, comment on the issue with what works, what failed and why in plain words, swap `in-progress` for `ai-parked`, and remove the worktree if it comes off cleanly. Tell the user the same thing in three or four sentences, with the smallest next step: usually a narrower request, or a question only they can answer. Never present a failed run as finished.
