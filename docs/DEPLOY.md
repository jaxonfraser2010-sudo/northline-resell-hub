# Putting the store online

You will create accounts with these services. Use the same business email for all of them, and turn on two-step sign-in for each.

| Service | What it does | Needed for | Cost |
| --- | --- | --- | --- |
| GitHub | Stores the code | Going online | Free |
| Netlify | Runs the website, its database and its pictures | Going online | Free to start |
| Stripe | Takes card payments | Selling | A fee on each sale |
| Resend | Sends order emails | Selling | Free to start |

Netlify's free plan allows business use. It gives 300 credits a month, and there is no bill if they run out: the site **pauses** until the next month, or until you upgrade. Each time the site is published from code costs credits, and so does each visitor. Editing products in the dashboard does not publish from code. Keep an eye on **Usage & billing** in Netlify, and upgrade before a busy launch. Check current limits on [Netlify's pricing page](https://www.netlify.com/pricing/).

## Part 1: Get a public address

**Done.** The store is at [northline-resale.netlify.app](https://northline-resale.netlify.app), in the Netlify project `northline-resale`. The database and starting products are in place, and visitors do not have to sign in. Checkout is closed, and says so.

One step is left, and only the owner can do it: open `/admin/setup` on that address, enter the setup code (the value of `ADMIN_SETUP_TOKEN` in Netlify) and create the owner account. The page then switches itself off.

You can change the first part of the address under the project's name in its settings.

Keep the GitHub repository public if you connect it to Netlify on the free plan, which can refuse to publish a private repository's changes unless each was made by a member of your Netlify account. It contains no passwords or keys, and it must stay that way.

### Setting it up again from nothing

1. In Netlify, choose **Add new project > Import an existing project > GitHub**, and pick this repository. The build settings fill themselves in.
2. Add one **environment variable**: `ADMIN_SETUP_TOKEN`, at least 24 random characters. Do not share it.
3. Press **Deploy**. Netlify creates the database, adds the starting products and publishes the store.
4. Make the project public in its visitor access settings, but keep deploy previews private. New projects can start private.
5. In the build settings, turn **Deploy Previews** off. They come with a copy of your real database. `netlify.toml` already skips them, and this is a second lock.

## Part 2: Test payments

1. **Stripe.** Create an account and stay in test mode (Stripe may call it a sandbox).
2. Copy the test **secret key** (`sk_test_...`) into Netlify as `STRIPE_SECRET_KEY`.
3. In Stripe, add a webhook endpoint for `https://your-address/api/stripe/webhook` with these events:
   - `checkout.session.completed`
   - `checkout.session.async_payment_succeeded`
   - `checkout.session.async_payment_failed`
   - `checkout.session.expired`
   - `charge.refunded`
4. Copy its **signing secret** (`whsec_...`) into Netlify as `STRIPE_WEBHOOK_SECRET`, then redeploy.
5. In the dashboard, work through the list on the Overview page. Then turn checkout on.
6. Place an order with Stripe's test card `4242 4242 4242 4242`, any future date and any code. Check that:
   - the order page says it is confirmed;
   - the order appears in the dashboard and the stock went down;
   - Stripe shows the webhook was delivered.
7. Refund it in Stripe, and check the dashboard shows the refund.

## Part 3: Email

1. **Resend.** Create an account and verify your domain. Email cannot be sent from a `netlify.app` address.
2. Add `RESEND_API_KEY` and `EMAIL_FROM` (such as `Your Store <orders@yourdomain.ca>`) in Netlify, then redeploy.
3. Place another test order and check that the email arrives.

## Part 4: Your own domain

1. Buy a domain, then add it in Netlify under **Domain management**. Netlify sets up HTTPS for you.
2. Set `NEXT_PUBLIC_SITE_URL` to the full address, such as `https://www.yourdomain.ca`, and redeploy.
3. Change the Stripe webhook address to match.

## Part 5: Go live

1. Finish every item in [LAUNCH-CHECKLIST.md](LAUNCH-CHECKLIST.md).
2. In Stripe, activate your account. Then replace both Stripe values in Netlify with the **live** ones. The live webhook has its own signing secret.
3. Redeploy. In Settings, confirm the policies have been reviewed, and turn checkout on.
4. Buy something small yourself with a real card, check every step, then refund it.
5. Put your address in your Instagram bio.

## Later changes

- Products, prices, pictures, orders, homepage text and policies: use the dashboard. No code is needed.
- Code changes: the first version was sent to Netlify directly, so pushing to GitHub does not publish anything yet. Either ask Claude to publish, or connect the repository under the project's build settings, and then each push publishes by itself. Group small changes together, because each publish uses credits.
- Changed an environment variable? Redeploy, or it will not take effect.

## Using Vercel instead

The store also runs on Vercel, with Supabase for the database and pictures. Vercel's free Hobby plan is for non-commercial use, so a store needs its paid Pro plan.

1. Import the repository at [vercel.com/new](https://vercel.com/new) and add `ADMIN_SETUP_TOKEN` and `CRON_SECRET`, each a different long random value.
2. Press **Deploy**. This first try fails with "No database configured".
3. Open **Storage**, choose **Supabase**, create a database and connect it for Production. Then redeploy.
4. In the privacy policy, change "Netlify" to "Vercel" and add Supabase. Then open `/admin/setup` and create the owner account.
