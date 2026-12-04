# سجل الحلقة — Cloudflare Worker + D1

The full step-by-step guide (English) is in the Claude Doc "Halaqa Tracker — Deploying to Cloudflare".

Quick version:
1. Cloudflare → Storage & databases → D1 → Create database `halaqa-db` → Console → paste `schema.sql` → Execute. Copy its **Database ID**.
2. Paste the ID into `wrangler.jsonc` (replace `PASTE-YOUR-DATABASE-ID-HERE`).
3. Push this folder to a private GitHub repo.
4. Cloudflare → Workers & Pages → Create application → Import a repository → pick the repo → Deploy.
5. Worker → Settings → Variables and Secrets → add secrets `ADMIN_CODE` and `JOIN_CODE`.
6. Open `https://halaqa.<your-subdomain>.workers.dev` and register with ADMIN_CODE first.
