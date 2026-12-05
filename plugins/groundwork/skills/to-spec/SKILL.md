---
name: to-spec
description: Turn the current conversation into a spec and publish it as one GitHub issue that records a large feature before it is split into tickets. No interview, just synthesis of what was already discussed. Use only when the user has asked for a spec, or when /groundwork:intake hands over; it publishes to GitHub, so never on your own initiative.
---

<!-- Modified copy of mattpocock/skills skills/engineering/to-spec at 72188b29f453b07d5759c56e303e1542cb1cea92. MIT License, Copyright (c) 2026 Matt Pocock; see THIRD_PARTY_NOTICES.md at the plugin root. Changes: model-invocable with a narrow trigger, user approval before publishing, labelled ready-for-human because /groundwork:work only runs tickets split from it. -->

# To Spec

This skill takes the current conversation context and codebase understanding and produces a spec. Do NOT interview the user; just synthesize what you already know.

The tracker conventions are in `docs/agents/issue-tracker.md` and the label vocabulary in `docs/agents/triage-labels.md`. If either is missing, tell the user to run `/groundwork:init` and stop.

## Process

1. Explore the repo to understand the current state of the codebase, if you haven't already. Use the project's domain glossary vocabulary throughout the spec, and respect any ADRs in the area you're touching and `AGENTS.md`'s `## Conventions`.

2. Sketch out the seams at which you're going to test the feature. Existing seams should be preferred to new ones. Use the highest seam possible. If new seams are needed, propose them at the highest point you can. The fewer seams across the codebase, the better - the ideal number is one.

   Check with the user that these seams match their expectations.

3. Write the spec using the template below and show it to the user. Publish nothing until they approve it.

4. Publish it as one GitHub issue (`gh issue create --body-file`) labelled `ready-for-human`, not `ready-for-agent`: a whole spec is too big for one worker, and `/groundwork:work` only runs the tickets `groundwork:to-tickets` splits from it. Report the issue number; the next step is `groundwork:to-tickets` on it.

<spec-template>

## Problem Statement

The problem that the user is facing, from the user's perspective.

## Solution

The solution to the problem, from the user's perspective.

## User Stories

A LONG, numbered list of user stories. Each user story should be in the format of:

1. As an <actor>, I want a <feature>, so that <benefit>

<user-story-example>
1. As a mobile bank customer, I want to see balance on my accounts, so that I can make better informed decisions about my spending
</user-story-example>

This list of user stories should be extremely extensive and cover all aspects of the feature.

## Implementation Decisions

A list of implementation decisions that were made. This can include:

- The modules that will be built/modified
- The interfaces of those modules that will be modified
- Technical clarifications from the developer
- Architectural decisions
- Schema changes
- API contracts
- Specific interactions

Do NOT include specific file paths or code snippets. They may end up being outdated very quickly.

Exception: if a prototype produced a snippet that encodes a decision more precisely than prose can (state machine, reducer, schema, type shape), inline it within the relevant decision and note briefly that it came from a prototype. Trim to the decision-rich parts, not a working demo, just the important bits.

## Testing Decisions

A list of testing decisions that were made. Include:

- A description of what makes a good test (only test external behavior, not implementation details)
- Which modules will be tested
- Prior art for the tests (i.e. similar types of tests in the codebase)

## Out of Scope

A description of the things that are out of scope for this spec.

## Further Notes

Any further notes about the feature.

</spec-template>
