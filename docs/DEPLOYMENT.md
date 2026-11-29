# Deployment

Cloudflare Workers is the target deployment. No deployment, DNS change, or removal of the existing Vercel deployment was performed.

Configure production Worker secrets through Wrangler, run the reviewed database migration from a controlled terminal, run `npm.cmd run build` and `npm.cmd run test`, then deploy only after a preview has verified static routes, `/api/health`, authentication, and media upload. Roll back by redeploying the last verified Worker version.
