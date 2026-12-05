---
name: to-tickets
description: Break a plan, spec issue, or the current conversation into tracer-bullet GitHub issues with native blocking links, acceptance criteria, and routing labels, ready for /groundwork:work. Use only when the user has asked to turn the work into tickets or issues, or when /groundwork:intake hands over; it publishes to GitHub, so never on your own initiative.
---

<!-- Modified copy of mattpocock/skills skills/engineering/to-tickets at 72188b29f453b07d5759c56e303e1542cb1cea92. MIT License, Copyright (c) 2026 Matt Pocock; see THIRD_PARTY_NOTICES.md at the plugin root. Changes: model-invocable with a narrow trigger, GitHub only, native blockers only, routing label and out-of-scope list on every ticket. -->

# To Tickets

Break a plan, spec, or conversation into a set of **tickets**: tracer-bullet vertical slices, each declaring the tickets that **block** it, published as GitHub issues that `/groundwork:work` can run without a triage pass.

The tracker conventions are in `docs/agents/issue-tracker.md` and the label vocabulary in `docs/agents/triage-labels.md`. If either is missing, tell the user to run `/groundwork:init` and stop.

## Process

### 1. Gather context

Work from whatever is already in the conversation context. If the user or `/groundwork:intake` passes a reference (an issue number or URL), fetch it with `gh issue view <n> --json title,body,comments` and read its full body and comments.

### 2. Explore the codebase (optional)

If you have not already explored the codebase, do so to understand the current state of the code. Ticket titles and descriptions should use the project's domain glossary vocabulary, and respect ADRs in the area you're touching. Read `AGENTS.md`'s `## Conventions` so no ticket asks for something they forbid.

Look for opportunities to prefactor the code to make the implementation easier. "Make the change easy, then make the easy change."

### 3. Draft vertical slices

Break the work into **tracer bullet** tickets.

<vertical-slice-rules>

- Each slice cuts a narrow but COMPLETE path through every layer (data, logic, interface, tests): vertical, NOT a horizontal slice of one layer
- A completed slice is demoable or verifiable on its own
- Each slice is sized to fit in a single fresh context window
- Any prefactoring should be done first

</vertical-slice-rules>

Give each ticket its **blocking edges**: the other tickets that must complete before it can start. A ticket with no blockers can start immediately.

**Wide refactors are the exception to vertical slicing.** A **wide refactor** is one mechanical change (rename a column, retype a shared symbol) whose **blast radius** fans across the whole codebase, so a single edit breaks thousands of call sites at once and no vertical slice can land green. Don't force it into a tracer bullet; sequence it as **expand–contract**. First expand: add the new form beside the old so nothing breaks. Then migrate the call sites over in batches sized by blast radius (per package, per directory), each batch its own ticket blocked by the expand, keeping CI green batch to batch because the old form still exists. Finally contract: delete the old form once no caller remains, in a ticket blocked by every migrate batch. When even the batches can't stay green alone, keep the sequence but let them share an integration branch that all block a final integrate-and-verify ticket; green is promised only there.

Give each ticket its **route**, exactly one of:

- `ui`: visual or interface work someone has to see working
- `chore`: one mechanical pattern applied exactly as the ticket names it (expand–contract migrate batches usually are)
- `complex`: cross-cutting, security- or data-sensitive, or risky
- none: everything else (the default worker)

Use the label strings `docs/agents/triage-labels.md` maps these to, if it maps them differently.

### 4. Quiz the user

Present the proposed breakdown as a numbered list. For each ticket, show:

- **Title**: short descriptive name
- **Blocked by**: which other tickets (if any) must complete first
- **Route**: `ui`, `chore`, `complex`, or none
- **What it delivers**: the end-to-end behaviour this ticket makes work

Ask the user:

- Does the granularity feel right? (too coarse / too fine)
- Are the blocking edges correct: does each ticket only depend on tickets that genuinely gate it?
- Are the routes right?
- Should any tickets be merged or split further?

Iterate until the user approves the breakdown. Publish nothing before that approval, even when another skill handed over to you.

### 5. Publish the tickets

Publish one issue per ticket in dependency order (blockers first) so each ticket's blocking edges can reference real issue numbers. Write each body to a file and use `gh issue create --body-file`.

- **Blockers are native only.** Set them with `gh issue create --blocked-by <n>,<n>` (or `gh issue edit <n> --add-blocked-by <blocker>` afterwards; `gh` 2.94 or newer). Never write a blocker in the body as text: `/groundwork:work` cannot see text blockers, and the `native-blockers` hook refuses them.
- **Labels.** Apply `ready-for-agent` and the ticket's route label (none for the default route) unless the user said otherwise.
- **Parent.** If the source was an existing issue, make each ticket its sub-issue (the tracker doc's operation). Do NOT close or modify the parent issue.

Work the **frontier**: any ticket whose blockers are all done. For a purely linear chain that means top to bottom.

End by listing the published issues as `#<n> <title> (route, blocked by #<x>)` and the frontier, so the next step can be `/groundwork:work #<frontier issues>`.

<issue-template>

## Parent

The parent issue's title followed by its reference. Omit when there is no parent.

## What to build

The end-to-end behaviour this ticket makes work, from the user's perspective, not layer-by-layer implementation.

## Acceptance criteria

- [ ] Criterion 1
- [ ] Criterion 2

## Out of scope

- What this ticket must not change, including what neighbouring tickets cover.

</issue-template>

Avoid specific file paths or code snippets: they go stale fast. Exception: if a prototype produced a snippet that encodes a decision more precisely than prose can (state machine, reducer, schema, type shape), inline it and note briefly that it came from a prototype. Trim to the decision-rich parts, not a working demo, just the important bits.
