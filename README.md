# Khadamat خدمات

A private, Arabic-first directory of tradespeople and professionals that neighbours have actually used. Next.js on Netlify, Neon for data and sign-in, both on free plans.

- **Directory:** search by job, name or landmark in everyday Egyptian Arabic, then call or WhatsApp.
- **Questions:** ask the neighbours, answer with a person, share the question to WhatsApp.
- **Recommend:** paste a WhatsApp message to fill the form. An admin approves before anyone sees it.
- **Admin:** approve neighbours and recommendations, settle reports, share or replace the invite link.

## Run it locally

Needs Node 22+ and a Neon branch that is not the live one.

```bash
npm install
cp .env.example .env.local  # paste the branch's Auth and Data API URLs, and a random secret
npm run dev                 # http://localhost:3000
```

The first person to sign in opens the group and owns it. Any admin can add more admins on the admin page; only the owner can take the role away.

## Checks

```bash
npm run typecheck
npm test              # Arabic text, search, phone numbers, WhatsApp paste
npm run test:access   # who can see and do what, on a throwaway local database (needs Docker)
```

## Put it online

1. **Neon:** create a project in **AWS US East (Ohio)**, next to where Netlify's free plan runs the app. Enable Auth, then the Data API with Neon Auth and *without* the default grants.
2. **Database:** `psql "$DATABASE_URL" -1 -f db/schema.sql`, then press "Refresh schema cache" on the Data API page.
3. **Neon Auth settings:** require email verification, by code. Turn on "Revoke sessions on password reset", turn off "Allow localhost" and the organization plugin, and add the site's address to the trusted domains.
4. **Netlify:** set `NEON_AUTH_BASE_URL`, `NEON_DATA_API_URL` and `NEON_AUTH_COOKIE_SECRET`, then deploy.
5. **Straight away:** open the site, sign in and create the group. Until someone does, the first person to sign in becomes the owner.
6. **Google sign-in:** Neon's shared Google keys are for testing only. Create an OAuth web client in Google Cloud with the redirect URI that Neon shows, and give Neon its ID and secret.
7. **Email codes:** Neon's shared sender is meant for testing and is limited. Connect your own SMTP sender before inviting many people who don't use Google.

Requiring verification matters: without it, someone could register a neighbour's address with their own passphrase and share the account when that neighbour later uses Google.

Netlify's free plan has 300 credits a month and pauses the site when they run out. Each production deploy costs 15, so test on a Neon branch locally and deploy finished work only.

## How access works

Tables are read-only to the app and protected by row-level security, so only approved members see their group. Every change goes through a database function in `db/schema.sql` that checks who is calling. The app holds no database password: it passes on the signed-in neighbour's own token.
