---
name: designer
description: Implement Figma mockups across a whole app, site, or game UI with the Fable-powered designer agent, filling in pages the mockups do not cover from the design system behind them. Takes an optional effort level.
argument-hint: "[low|medium|high|xhigh|max] <Figma link(s) and pages in scope>"
disable-model-invocation: true
---

# Designer

Request: `$ARGUMENTS`.

1. **Effort.** If the first word is `low`, `medium`, `high`, `xhigh`, or `max`, that is the effort level and the rest is the brief. Otherwise the effort is `high` and the whole request is the brief.
2. **Brief.** The brief needs at least one Figma link. If it has none, ask the user for it and stop. If the pages in scope are not named, the scope is the whole interface; say so in one line.
3. **Delegate.** Invoke the `groundwork:designer` agent with `effort` set to the level from step 1 and the brief verbatim, plus the repo's absolute path. Do not read the Figma file or the code yourself; the agent does.
4. **Record conventions.** When the agent's report lists new conventions, invoke `groundwork:adr-writer` with that part of the report verbatim and the repo's absolute path, telling it not to commit.
5. **Report.** Relay the agent's report to the user: pages done and inferred, deviations, verification, gate results, and the decisions it lists for review. Do not commit.
