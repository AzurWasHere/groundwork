# Profile: web (Node)

## Detect

`package.json` at the root with a web framework among its dependencies (`next`, `react`, `vue`, `svelte`, `astro`, `remix`, `nuxt`). The proposals below are written for pnpm, Next.js, Vitest and Prisma; translate each to the package manager, framework and tools the repo really uses.

## Questions

- Package manager: read the lockfile (`pnpm-lock.yaml`, `package-lock.json`, `yarn.lock`, `bun.lockb`); ask only when there is none.
- Does any test touch a real database or other shared service? Those become `test-shared`.
- Which locales does the UI ship, and where do message files live? Skip the i18n lines when there is no i18n.

## Project

`interface`: the framework's routes folder (`app/` or `pages/`), shared components (for example `src/components/`), and the design tokens or theme file.

## Gates

| Gate           | Proposal                                                                        | Notes                                                                        |
| -------------- | ------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| `setup`        | `pnpm install --frozen-lockfile`                                                | Add the code generators that postinstall does not run (`prisma generate`).   |
| `copy`         | `.env .env.local`                                                               | Only files that exist.                                                       |
| `lint`         | `pnpm lint`                                                                     |                                                                              |
| `format`       | `pnpm exec prettier --check .`                                                  |                                                                              |
| `typecheck`    | `pnpm typecheck`, else `pnpm exec tsc --noEmit`                                 |                                                                              |
| `test`         | `pnpm test`                                                                     |                                                                              |
| `test-related` | `pnpm exec vitest related --run --passWithNoTests <files>`                      | With several Vitest projects, add `--project <name>` per non-shared project. |
| `test-shared`  | `pnpm exec vitest run --project integration`                                    | Trigger paths: `prisma/`, migrations, DB access code.                        |
| `build`        | `pnpm build`                                                                    |                                                                              |
| `dev`          | `pnpm dev --port <port>`                                                        | `http://localhost:<port>`                                                    |

## Visual verification

Unattended: yes

1. Load the `agent-browser` skill, then run `agent-browser skills get core` for usage; if the command is missing, use `npx agent-browser`.
2. Start `dev` inside the worktree on a free port other than 3000, which the user may be using.
3. Exercise the changed UI: navigate, interact, check the console for errors, and confirm each acceptance criterion visually. Check every shipped locale and a narrow viewport (about 390px).
4. Save screenshots of the changed states to the screenshot folder the delegation names, never inside the worktree, and list their paths.
5. Stop the dev server.

If the change needs authenticated or seeded data that cannot be created locally, say so; never imply verification that did not happen.

## Conventions

- Reuse the repo's components and design tokens before writing new markup; extend variants rather than restyle locally.
- All user-facing text goes through the i18n library, with keys added to every locale's message file with identical structure.
- Semantic HTML before ARIA; keyboard access and visible focus are required; handle loading, empty and error states.
- Server-only code (secrets, DB clients) never imports into client components.
- Validate every input at the server boundary; authorize next to the data access, never from client state.
- Schema migrations and destructive data operations only when the issue explicitly approves them.

## Review checklist

### Server/client boundaries

- Server-only modules imported into client code; secrets or env values reaching the bundle.
- Data fetched on the server and passed to the client without trimming private fields.

### Database

- Input validation; authorization near data access; excessive field selection; unsafe mutations; missing transactions; race conditions; migration safety; raw models exposed to the client.

### Internationalization

- Hardcoded user-facing strings; keys missing from a locale; concatenated translated fragments; locale-insensitive formatting; server messages translated on the client.

### Accessibility

- Semantic HTML; keyboard access; focus behaviour; accessible names and form labels; dialogs, popovers and menus; responsive layout.

## Settings

Extra allow rules: `Bash(agent-browser *)`, `PowerShell(agent-browser *)`, `Bash(npx agent-browser *)`, `PowerShell(npx agent-browser *)`.

Extra ask rules: database migration and reset commands, for example `Bash(pnpm exec prisma migrate *)`, `PowerShell(pnpm exec prisma migrate *)`, `Bash(pnpm exec prisma db *)`, `PowerShell(pnpm exec prisma db *)`.
