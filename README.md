# Designer resale store

An online store for an independent resale business in New Brunswick, Canada: storefront, cart, Stripe checkout, orders and a private dashboard. The store is called Northline. You can change the name in the dashboard under Settings.

- **Put it online:** [docs/DEPLOY.md](docs/DEPLOY.md)
- **What to supply before opening:** [docs/LAUNCH-CHECKLIST.md](docs/LAUNCH-CHECKLIST.md)

## Built with

Next.js, React, TypeScript, Tailwind CSS, PostgreSQL, Drizzle ORM, Stripe Checkout and Resend. It is set up for Netlify, and also runs on Vercel with Supabase.

## Run it on your own computer

You need Node.js 22 or newer and an empty PostgreSQL database.

```bash
npm install
cp .env.example .env.local   # then fill in DATABASE_URL and ADMIN_SETUP_TOKEN
npm run db:migrate
npm run db:seed
npm run dev
```

Open http://localhost:3000, then http://localhost:3000/admin/setup to create the owner account.

`db:migrate` and `db:seed` read `DATABASE_URL` from the terminal, so export it there too. Seeding only fills an empty store. It never overwrites your products or settings.

## Checks

```bash
npm run typecheck
npm run lint
npm test            # needs TEST_DATABASE_URL, a database whose name ends in _test
npm run test:e2e    # needs E2E_DATABASE_URL, a database whose name ends in _e2e
```

Tests erase those databases, and refuse to run against any other name. They use a stand-in for Stripe (`tests/support/fake-stripe.ts`). Set `STRIPE_MOCK_URL` to a running copy of [stripe-mock](https://github.com/stripe/stripe-mock) to have every request checked against Stripe's published API as well.

## Where things are

| Folder | What it holds |
| --- | --- |
| `src/app/(store)` | Pages customers see |
| `src/app/admin` | The dashboard and its actions |
| `src/app/api` | Cart, checkout, Stripe webhook, forms |
| `src/lib` | Pricing, orders, sign-in, email, storage |
| `src/content` | Starting products and policy drafts |
| `src/db`, `drizzle` | Database tables and migrations |
| `tools/imagery` | The script that made the stand-in pictures |

## How money and stock are protected

- The browser sends product ids and quantities only. The server reads prices from the database.
- Stock is set aside when a customer goes to pay, and returned if they do not. Two people cannot buy the last item.
- An order is marked paid only when Stripe says so, through a signed webhook or a direct question to Stripe.
- An item cannot be paid for until its stock has been counted and, for fragrance, its size is filled in.
- Card details are entered on Stripe's page. They never reach this server.

## Forgotten dashboard password

Another owner can set a new one under Staff. If nobody can sign in, run this with the production `DATABASE_URL` set:

```bash
ADMIN_EMAIL=you@example.com ADMIN_PASSWORD='a new long password' npm run admin:reset
```
