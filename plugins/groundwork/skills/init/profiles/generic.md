# Profile: generic

## Detect

Always matches. Used when no other profile does, or when the user forces it.

## Questions

Interview the user for anything the repo does not answer, one gate at a time, with your best guess from the repo first. Start from the manifest you found:

| Found                         | Starting guesses                                                                                                   |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| `Cargo.toml`                  | `cargo fetch`; `cargo clippy -- -D warnings`; `cargo fmt --check`; `cargo test`; `cargo build --release`           |
| `go.mod`                      | `go mod download`; `go vet ./...`; `gofmt -l .` (fails on output); `go test ./...`; `go build ./...`               |
| `pyproject.toml`              | `uv sync` or `pip install -e .[dev]`; `ruff check`; `ruff format --check`; `mypy` or `pyright`; `pytest`           |
| `*.csproj` / `*.sln`          | `dotnet restore`; `dotnet format --verify-no-changes`; `dotnet test`; `dotnet build`                               |
| `ProjectSettings/` (Unity)    | Ask: tests usually run through the Unity editor in batch mode (`-runTests -batchmode`); build through a build script |
| `project.godot`               | Ask: `gdlint` / `gdformat --check`; tests through GUT or gdUnit in headless mode                                    |
| `package.json` without a web framework | As the web profile, without the visual-verification and i18n parts                                         |

Also ask:

- Is there anything an agent can see the result of (a browser, a simulator, an editor with an MCP server, screenshots from a CLI)? That becomes the visual-verification procedure; otherwise it is the person-checks variant.
- Any tests that share one resource (a database, a device, a running editor)? Those become `test-shared`.
- Which commands publish, deploy, or touch live data? Those become ask rules.

## Project

`interface`: ask where the user-facing interface lives and how its screens are listed; `none` for libraries, services and CLIs.

## Gates

Whatever the interview settles, each command proven by running it. Prefer what CI already runs.

## Visual verification

From the interview, starting with `Unattended: yes` only when an agent can finish every step alone. When nothing can be seen by an agent: `Unattended: no`, list exact steps for a person to check, and report the change as not visually verified.

## Conventions

From the repo's README, contributing guide, existing lint config and the user. Keep only rules an agent could break; one line each.

## Review checklist

From the interview: ask which failure areas matter most on this platform (data safety, concurrency, platform boundaries, accessibility, performance) and write one subsection for each.

## Settings

Extra allow rules: the gate commands. Extra ask rules: every publish, deploy, release, or live-data command the user named.
