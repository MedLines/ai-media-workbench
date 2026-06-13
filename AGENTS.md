<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

## Repo guide

- **Package manager**: pnpm
- **Fresh setup**: `pnpm db:seed` (after `pnpm install`; no `.env` needed for the mock demo)
- **Verification**: `pnpm verify` (typecheck, lint, tests)
- **Docs**: start with `README.md`, then `docs/local-setup.md` for provider configuration
- **Do not commit**: `.env.local`, `data/`, or database files
