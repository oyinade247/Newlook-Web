# New Look Spa: website (Next.js 15)

The customer website for New Look Spa, covering treatments, the shop, the academy, checkout with Paystack, bookings and consent forms. It's built on the NewLook backend API (the `../NewLook` project). The design system is documented in [DESIGN.md](./DESIGN.md).

Built with Next.js 15 (App Router), React 19, Tailwind CSS v4 and Framer Motion 12.

## Run locally

1. Start the backend first (see `../NewLook/DEPLOYMENT.md` §2). For realistic demo content on an empty database:

   ```bash
   cd ../NewLook
   .venv/bin/alembic upgrade head
   .venv/bin/uvicorn newlook.main:app --port 8000      # keep running
   .venv/bin/python scripts/seed_demo.py               # treatments, products, academy classes
   ```

2. Start the website:

   ```bash
   cd ../NewLook-web
   cp .env.example .env.local      # defaults point at http://localhost:8000/api/v1
   npm install
   npm run dev                     # http://localhost:3000
   ```

   Open **http://localhost:3000**, not 127.0.0.1. The API's default CORS allow-list is `http://localhost:3000`.

3. Checks: `npm run typecheck` and `npm run build`.

### Local payments

With the backend's `PAYSTACK_MODE=local`, checkout creates a real held booking, but the payment page is a local placeholder, so the site goes straight to the confirmation screen ("Confirming your payment"). To complete a local test payment, send the signed webhook Paystack would send. See `../NewLook/tests/e2e/helpers.py::post_paystack_webhook`, or set `PAYSTACK_MODE=live` with Paystack **test** keys for the real hosted payment page.

## Environment variables

| Variable | Example | Notes |
|---|---|---|
| `NEXT_PUBLIC_API_BASE_URL` | `https://newlook-api.onrender.com/api/v1` | Backend base URL, no trailing slash |
| `NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY` | `pk_test_…` | Public key only; never the secret key |
| `NEXT_PUBLIC_GOOGLE_CLIENT_ID` | `…apps.googleusercontent.com` | Same client as the backend |
| `REVALIDATE_SECRET` | long random string | Must equal the backend's `FRONTEND_REVALIDATE_SECRET` |

## Deploy to Vercel

1. Push this folder to its own Git repository.
2. Go to vercel.com → **Add New → Project**, import the repo. The framework preset is **Next.js**; no build settings need changing.
3. Add the four environment variables above for Production and Preview, then click **Deploy**.
4. On the backend (Render), set:
   - `CORS_ALLOW_ORIGINS=https://<your-app>.vercel.app` (plus any custom domain)
   - `FRONTEND_REVALIDATE_URL=https://<your-app>.vercel.app/api/revalidate`
5. Add the Vercel domain to the Cloudflare R2 bucket CORS policy and to the Google OAuth authorised origins (`../NewLook/DEPLOYMENT.md` §3).

Branding and CMS images refresh within 60 seconds on their own, and instantly when the backend calls `/api/revalidate` after an admin edit.

## Structure

```
app/(site)/     public site: home, services, shop, academy, checkout (+ guest order page), bookings,
                consent form, student area (/academy/me), Google callback
app/admin/      admin console: overview, today, book for a customer, clients, payments, orders, products,
                treatments, business lines, academy (programmes, classes, applications, certificates),
                compliance (consent and ID), staff and roles, brand and photos, settings
components/     site and admin components (admin kit in components/admin/kit.tsx)
lib/            api client, i18n (lib/i18n: en is the source, fr typed against it), business lines,
                permissions, formatting (FCFA, Abidjan time)
```

## Status

Everything listed above is built and wired to the API, in **French (default for French browsers) and
English**. The site is checked with headless-Chrome flows at phone, tablet and desktop sizes. The
backend repo's `07-frontend-low-level-design.md` (addendum 2026-12-01) has the details.

**Before going live:** real Paystack keys and an email provider, set on the backend (see the backend
`DEPLOYMENT.md`, section 6). Locally, payments use the demo payment page and emails are stored
instead of being sent.
