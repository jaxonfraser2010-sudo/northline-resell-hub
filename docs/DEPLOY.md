# Putting the store online

You will create accounts with four services. Use the same business email for all of them, and turn on two-step sign-in for each.

| Service | What it does | Needed for |
| --- | --- | --- |
| GitHub | Stores the code | Going online |
| Vercel | Runs the website | Going online |
| Supabase | Database and pictures | Going online |
| Stripe | Takes card payments | Selling |
| Resend | Sends order emails | Selling |

Vercel's free Hobby plan is for non-commercial use. A store needs the paid Pro plan. Check current prices on each site before you sign up.

## Part 1: Get a public address

1. **GitHub.** Done: this repository holds the project. It contains no passwords or keys, and it must stay that way, because they belong in Vercel. A store does not need public code, so you can make it private under **Settings > General > Danger Zone > Change visibility**.
2. **Vercel.** Sign up with your GitHub account. Choose **Add New > Project** and import the repository. Do not press Deploy yet.
3. Under **Environment Variables**, add:
   - `ADMIN_SETUP_TOKEN`: at least 24 random characters. A password manager can make one.
   - `CRON_SECRET`: another long random value.
4. Press **Deploy**. This first attempt is expected to **fail** with "No database configured", because the database comes next.
5. In the Vercel project, open **Storage**, choose **Supabase**, create a database, and connect it to the project for Production. Pick a Canadian region if one is offered.
6. Open **Deployments**, find the latest one, and choose **Redeploy**. The build creates the tables and adds the starting products.
7. Open the address Vercel gives you, such as `https://your-project.vercel.app`. Try it in a private window and on your phone's mobile data. You should not be asked to sign in to anything.
   - If you see a Vercel sign-in page, open **Settings > Deployment Protection** and make sure the production address is public.
8. Go to `/admin/setup` on that address straight away. Enter your setup token and create your owner account. The page then switches itself off.

The site is now public. Checkout is closed, and says so.

## Part 2: Test payments

1. **Stripe.** Create an account and stay in test mode (Stripe may call it a sandbox).
2. Copy the test **secret key** (`sk_test_...`) into Vercel as `STRIPE_SECRET_KEY`.
3. In Stripe, add a webhook endpoint for `https://your-address/api/stripe/webhook` with these events:
   - `checkout.session.completed`
   - `checkout.session.async_payment_succeeded`
   - `checkout.session.async_payment_failed`
   - `checkout.session.expired`
   - `charge.refunded`
4. Copy its **signing secret** (`whsec_...`) into Vercel as `STRIPE_WEBHOOK_SECRET`, then redeploy.
5. In the dashboard, work through the list on the Overview page. Then turn checkout on.
6. Place an order with Stripe's test card `4242 4242 4242 4242`, any future date and any code. Check that:
   - the order page says it is confirmed;
   - the order appears in the dashboard and the stock went down;
   - Stripe shows the webhook was delivered.
7. Refund it in Stripe, and check the dashboard shows the refund.

## Part 3: Email

1. **Resend.** Create an account and verify your domain. Email cannot be sent from a `vercel.app` address.
2. Add `RESEND_API_KEY` and `EMAIL_FROM` (such as `Your Store <orders@yourdomain.ca>`) in Vercel, then redeploy.
3. Place another test order and check that the email arrives.

## Part 4: Your own domain

1. Buy a domain, then add it in Vercel under **Settings > Domains**. Vercel sets up HTTPS for you.
2. Set `NEXT_PUBLIC_SITE_URL` to the full address, such as `https://www.yourdomain.ca`, and redeploy.
3. Change the Stripe webhook address to match.

## Part 5: Go live

1. Finish every item in [LAUNCH-CHECKLIST.md](LAUNCH-CHECKLIST.md).
2. In Stripe, activate your account. Then replace both Stripe values in Vercel with the **live** ones. The live webhook has its own signing secret.
3. Redeploy. In Settings, confirm the policies have been reviewed, and turn checkout on.
4. Buy something small yourself with a real card, check every step, then refund it.
5. Put your address in your Instagram bio.

## Later changes

- Products, prices, pictures, orders, homepage text and policies: use the dashboard. No code is needed.
- Code changes: push to GitHub, and Vercel publishes them by itself.
- Changed an environment variable? Redeploy, or it will not take effect.
