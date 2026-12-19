# Najla Portfolio

Najla Nuricia Laudy's Astro portfolio uses EmDash for publishing. Solid renders the public islands. React powers the EmDash admin.

## Development

```bash
bun install --frozen-lockfile
bunx emdash secrets generate --write .env
bun run dev
```

Generate the local key once. For a remote preview, set `EMDASH_SITE_URL` in `.env` to the preview's HTTPS origin before setup. Keep the development server private. It includes EmDash's development-only sign-in shortcuts.

Open `/_emdash/admin/`, include the initial content and register your own passkey. Keep one published Profile. Projects use `/project/{slug}`; project tools are linked entries. Publish changes in EmDash without a Git commit. `seed/seed.json` is only for the first import, not a sync mechanism.

Local D1 and R2 live under `.wrangler/state`. For a production-style local preview, build with `PORTFOLIO_LOCAL=1 bun run build` before `bun run preview`. Run `bun run check` before release.

## Deployment

Main pushes trigger Alchemy. Before release, back up D1 and R2 and compare the public gallery to the seed. Review the Alchemy plan for the existing stage before applying it. Keep `PortfolioDatabase` and `PortfolioArt` in place. KV stores Astro sessions. Access restricts the admin and setup paths to the configured authors.

Alchemy generates `EmDashEncryptionKey` once per stage and supplies it to the Worker as the `EMDASH_ENCRYPTION_KEY` secret. Protect and back up the Alchemy state alongside D1. Replacing the resource or losing its state makes previously encrypted plugin settings unreadable. GitHub Actions only needs the Cloudflare credentials.

Complete production setup with the initial content enabled before directing visitors to the new Worker. The import downloads project media from the pinned Git revision into R2. Existing public art retains its `/media/art/` URLs and original R2 objects. Hidden art is not imported. New images uploaded through EmDash use its media library. Local edits and passkeys do not transfer to production.
