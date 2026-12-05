# Profile: Roblox (Rojo)

## Detect

Any of `default.project.json` (or another `*.project.json`), `rokit.toml`, `aftman.toml`, `foreman.toml`, `wally.toml`, `selene.toml` with `std = "roblox"`, or `.rbxl`/`.rbxlx` files at the root.

## Questions

- Toolchain manager: read `rokit.toml`, `aftman.toml` or `foreman.toml`. Missing tools (`rojo`, `selene`, `stylua`, `luau-lsp`, `wally`) can be added with `rokit add <owner>/<tool>`; offer it.
- Does all game content live in the Rojo project, or does part of it (the map, terrain, hand-placed models) live only in a Studio place file? This decides visual verification and a convention.
- Tests: does the repo already run any? If not, which kind does the user want: Lune for pure-Luau modules (fast, no Studio), Jest-Lua run inside the engine with `run-in-roblox` (needs Studio installed), or none for now?
- Who play-tests: an agent through the Roblox Studio MCP, or the user? Some people play-test everything themselves; respect it.
- Is the Roblox Studio MCP server connected on this machine (look for tools named `mcp__Roblox_Studio__*` or similar)? Note the server name for the settings rules.

## Project

`interface`: where ScreenGuis and other UI are built (code under the client source root, or instances in the place file), how to list the screens (HUD, menus, shops, prompts), and where shared UI components and the theme or style module live.

## Gates

| Gate           | Proposal                                                                                                                                                                 | Notes                                                                                                                       |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------- |
| `setup`        | `rokit install && wally install && rojo sourcemap default.project.json --output sourcemap.json` | Drop `wally install` when there is no `wally.toml`. Gitignore `sourcemap.json` unless the repo commits it. |
| `copy`         | `globalTypes.d.luau`                                                                                                                                                     | The Roblox type definitions `typecheck` needs; see below. Add any untracked secrets file the repo uses for Open Cloud keys. |
| `lint`         | `selene src`                                                                                                                                                             | Point at every source root the project file maps.                                                                           |
| `format`       | `stylua --check src`                                                                                                                                                     | Offer a `stylua.toml` when missing.                                                                                         |
| `typecheck`    | `luau-lsp analyze --platform=roblox --sourcemap=sourcemap.json --definitions=@roblox=globalTypes.d.luau src`                                                           | Add `--ignore` globs for vendored packages (`Packages/**`, `**/Vendor/**`).                                                  |
| `test`         | Lune: `lune run tests`; Jest-Lua: `rojo build test.project.json --output test.rbxl` then `run-in-roblox --place test.rbxl --script tests/run.server.luau`              | Use the repo's runner when it has one.                                                                                      |
| `test-related` | `none` unless the runner can filter by file                                                                                                                              |                                                                                                                             |
| `test-shared`  | `none`; the in-engine run when it opens Studio                                                                                                                           | Studio is one shared desktop app: two in-engine runs must not overlap. Trigger paths: the source roots.                      |
| `build`        | `rojo build default.project.json --output build.rbxl`                                                                                                                    | Gitignore the output.                                                                                                       |
| `dev`          | `rojo serve default.project.json --port <port>`                                                                                                                          | Studio's Rojo plugin must connect to `localhost:<port>`; that click is the user's unless the place is opened from a build. |

**Type definitions.** Download `globalTypes.d.luau` once, into the main checkout, from the tag that matches the repo's `luau-lsp` version in `rokit.toml` (never from `main`): `curl -sSfL -o globalTypes.d.luau https://raw.githubusercontent.com/JohnnyMorganz/luau-lsp/<version>/scripts/globalTypes.d.luau`. Gitignore it; the `copy` gate carries it into each worktree, so no worktree needs the network for it. Tell the user to download it again whenever they change the `luau-lsp` version.

`run-in-roblox` and `lune` are installed with `rokit add`. Prove every command in step 3 of init; the `luau-lsp` flags differ between versions, so check `luau-lsp analyze --help` when one is refused.

## Visual verification

Pick the variant that matches the answers to the questions. Write only that one into `AGENTS.md`.

**Agent, all content in Rojo.** First line: `Unattended: yes`.

1. Build the worktree's place to the screenshot folder the delegation names: `rojo build default.project.json --output <screenshot-folder>/verify.rbxl`.
2. Open it in Studio (`Start-Process <path> -PassThru` on Windows, `open <path>` on macOS) and record the process id.
3. Wait until the Studio MCP lists an instance for that file; use only that instance's id.
4. Start a play session, drive it (character navigation, keyboard and mouse input, `execute_luau` to reach the state under test), and check each acceptance criterion.
5. Capture the changed states with the MCP's screen capture into the screenshot folder, read the console output for errors, and list the paths.
6. Stop the play session and close that Studio process without saving.

**Agent, part of the content only in a Studio place.** First line: `Unattended: no`, because a person has to connect Studio to the worktree. Same as above, except steps 1 and 2: the user's Studio must be open on the place with the Rojo plugin connected to the worktree's `dev` server. If no connected instance shows the worktree's code, stop and report verification as impossible.

**User play-tests.** First line: `Unattended: no`. Do not open Studio or start a play session. Report exact steps for the user: which place, where to stand, what to press, what should happen. Report the change as not visually verified.

## Conventions

- The Rojo project is the source of truth for code; never edit synced scripts in Studio. Content that lives only in the place file (if the user said so) is edited in Studio and never recreated in code.
- The server is authoritative. Clients request; the server validates and changes game state.
- Every `RemoteEvent` and `RemoteFunction` handler checks argument types, ranges, ownership and rate before acting. Never trust a client's position, damage, currency or cooldown.
- Never call `RemoteFunction:InvokeClient`; it yields forever when the client errors or leaves.
- Logic and secrets live under `ServerScriptService` or `ServerStorage`; everything in `ReplicatedStorage` and `ReplicatedFirst` is visible to clients.
- New modules start with `--!strict`; public module functions have typed parameters and returns.
- Use the `task` library; never `wait`, `spawn` or `delay`.
- DataStore calls go through `pcall` with retry and respect the request budget; read-modify-write uses `UpdateAsync`; data saves on `PlayerRemoving` and in `game:BindToClose`, with session locking (or the repo's ProfileStore-style wrapper).
- `ProcessReceipt` is idempotent: record the receipt id, grant, then return `PurchaseGranted`; never grant twice.
- Disconnect every connection and `Destroy` every instance you create when its owner (player, character, round) goes away.
- Text from one player shown to others passes `TextService` filtering.
- With `StreamingEnabled`, client code waits for instances with a timeout and handles them never arriving.
- UI scales across phone, tablet, desktop and console: `Scale` sizes or `UIAspectRatioConstraint`, safe area respected, touch and gamepad input work.
- Content and asset-generation prompts follow the Roblox Community Standards and Terms of Use.

## Review checklist

### Client/server trust

- Remote handlers missing type, range, ownership or rate checks; game state changed on the client; secrets or server logic in replicated containers; `InvokeClient` anywhere.

### Data persistence

- DataStore calls outside `pcall`; `SetAsync` for read-modify-write; no save on leave or shutdown; missing session lock; key or schema changes without migration.

### Monetization

- `ProcessReceipt` not idempotent; product or pass ids hardcoded in several places; grants on the client.

### Memory and performance

- Connections never disconnected; instances never destroyed; per-frame allocations or `FindFirstChild` loops in `Heartbeat`/`RenderStepped`; unbounded tables keyed by player.

### Replication and streaming

- Client code assuming streamed instances exist; server code relying on client-created instances; large data sent through remotes every frame.

### UI and input

- Offset-only sizing; overlap with the top bar or safe area; missing touch or gamepad paths; hardcoded text that bypasses localization when the game localizes.

## Settings

Extra allow rules: the gate commands, plus `Bash(rokit install *)`, `PowerShell(rokit install *)`, `Bash(rojo sourcemap *)`, `PowerShell(rojo sourcemap *)`, `Bash(rojo build *)`, `PowerShell(rojo build *)`.

Extra ask rules, because they publish or touch live data: `Bash(rojo upload *)`, `PowerShell(rojo upload *)`, `Bash(rbxcloud *)`, `PowerShell(rbxcloud *)`, and, with the Studio MCP connected, its Open Cloud and save tools (for example `mcp__Roblox_Studio__open_cloud_invoke` and `mcp__Roblox_Studio__save_place`, using this machine's server name).
