# Khadamat خدمات

A private, Arabic-first directory of tradespeople and professionals that neighbours have actually used. Next.js on Vercel, Supabase for data and sign-in.

- **Directory:** search by job, name or landmark in everyday Egyptian Arabic, then call or WhatsApp.
- **Questions:** ask the neighbours, answer with a person, share the question to WhatsApp.
- **Recommend:** paste a WhatsApp message to fill the form. An admin approves before anyone sees it.
- **Admin:** approve neighbours and recommendations, settle reports, share or replace the invite link.

## Run it locally

Needs Node 22+ and Docker.

```bash
npm install
npx supabase start          # prints the API URL and publishable key
cp .env.example .env.local  # paste the publishable key
npm run dev                 # http://localhost:3000
```

Emails sent locally (confirmation, new passphrase) land in Mailpit at http://127.0.0.1:54324. The first person to sign in opens the group and owns it. Any admin can add more admins on the admin page; only the owner can take the role away.

For Google sign-in locally, set `SUPABASE_AUTH_GOOGLE_CLIENT_ID` and `SUPABASE_AUTH_GOOGLE_SECRET` before `npx supabase start`.

## Checks

```bash
npm run typecheck
npm test              # Arabic text, search, phone numbers, WhatsApp paste
npm run test:access   # who can see and do what. Needs the local stack, and EMPTIES its data
```

## Put it online

1. **Supabase:** create a project, then `npx supabase link` and `npx supabase db push`.
2. **Vercel:** import this repository and set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
3. **Supabase, Authentication, URL configuration:** set the site URL to the Vercel address and add `https://<address>/**` to the redirect URLs.
4. **Google sign-in:** create an OAuth web client in Google Cloud with the redirect URI `https://<project-ref>.supabase.co/auth/v1/callback`, then paste its ID and secret into Supabase, Authentication, Providers, Google.
5. **Email and passphrase:** keep "Confirm email" on and set the minimum password length to 12. Supabase's built-in mailer allows only a couple of messages an hour, so connect your own SMTP sender. Then paste the two files in `supabase/templates` into the email templates.
6. **Straight away:** open the site, sign in and create the group. Until someone does, the first person to sign in becomes the owner.

"Confirm email" matters: without it, someone could register a neighbour's address with their own passphrase and share the account when that neighbour later uses Google.

## How access works

Tables are read-only to the app and protected by row-level security, so only approved members see their group. Every change goes through a database function in `supabase/migrations` that checks who is calling. The app never uses a Supabase secret key.
