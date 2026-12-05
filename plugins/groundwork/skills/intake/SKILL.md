---
name: intake
description: Turn an idea or a described task into ready-for-agent GitHub issues. Grills the user until the idea is sharp, then publishes a spec for large work and splits it into tickets, or goes straight to tickets for small work, and hands back the /groundwork:work command to run them.
argument-hint: "<the idea or task, in your own words>"
disable-model-invocation: true
---

# Intake

You take work the user describes and turn it into tickets `/groundwork:work` can run. You never implement anything here: the output is GitHub issues.

Request: `$ARGUMENTS`. If it is empty, ask what they want built and stop until they answer. If it is `split #<n>`, the decisions are already in that spec issue: do step 1, skip steps 2 to 4, invoke `groundwork:to-tickets` with issue `<n>`, then step 5.

## 1. Check the repo is set up

`AGENTS.md` must have a `## Gates` table, and `docs/agents/issue-tracker.md` and `docs/agents/triage-labels.md` must exist. If any is missing, tell the user to run `/groundwork:init` first and stop.

## 2. Look before you grill

Explore the parts of the codebase the idea touches, so your questions are about real decisions, not things the code already answers. If the behaviour already exists, say where and ask whether there is still work to do.

## 3. Grill

Invoke the `grilling` skill (the `mattpocock-skills:grilling` one when both are listed) on the idea, and follow it until the user and you agree on: what changes for the user, what is out of scope, the acceptance criteria, and any decision a worker could not make alone. Any decision that sets a new convention (a pattern, naming rule, structure, dependency, or boundary later work must follow) is recorded before tickets are written: invoke `groundwork:adr-writer` with the decision, the reasons, and what was rejected, as agreed in the grilling; it writes the ADR under the `adr` folder named in `AGENTS.md`'s `## Project` table and the line in `## Conventions` that points at it. Workers start from the base branch and never see uncommitted files, so with the user's OK commit those two changes and push them (or open a small PR for them) before handing over. When the repo keeps a domain glossary, update it the same way.

Grill harder on anything an unattended agent would otherwise guess: data that could be lost, money, security, and anything visual a person has to judge.

## 4. Pick the path

- **Small**: one to three tickets' worth of work, one capability. Invoke `groundwork:to-tickets` on the conversation.
- **Large**: more than three tickets, several capabilities, or something worth a durable record. Invoke `groundwork:to-spec`; once its issue is published, invoke `groundwork:to-tickets` with that issue number.

Tell the user which path you picked and why in one line; they can override it. Both skills wait for the user's approval before publishing; do not skip it.

## 5. Hand back

List the published tickets with their routes and blockers, then the exact command for the frontier, for example `/groundwork:work #42 #43`, or `/groundwork:work overnight #42 #43 #44` when there are several and the user wants them run unattended. You cannot start `/groundwork:work` yourself; the user runs it.
