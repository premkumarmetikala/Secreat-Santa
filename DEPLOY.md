# Play across different networks

## Prepare the database
1. Create a new project at [Supabase](https://supabase.com/dashboard). Use a new, empty project so this game has its own keys.
2. Open SQL Editor, create a new query, paste the contents of schema.sql and run it once. The exchanges table has row-level security with no direct player access.
3. Open Authentication, then Sign In / Providers. Enable anonymous sign-ins and save.
4. Copy the project URL from Connect. In Project Settings → API Keys, locate the publishable key and create a secret key for this app. Keep the secret out of Git, screenshots, chat and the browser.

## Deploy
1. Verify that the GitHub main branch contains vercel.json and api/game.js.
2. At [Vercel](https://vercel.com/new), import premkumarmetikala/Secreat-Santa. Keep the repository root selected. Use Node 24.x, Vite and the included vercel.json. Leave build overrides off. The configured command is npm run build:vercel and output is dist.
3. Add the following in Environment Variables for Production. Use the actual values without quotes or trailing spaces.

| Name | Value |
|---|---|
| SUPABASE_URL | Project URL in the form https://your-reference.supabase.co |
| SUPABASE_PUBLIC_KEY | Publishable key starting with sb_publishable_ |
| SUPABASE_SERVICE_KEY | Secret key starting with sb_secret_ |

4. Click Deploy. Use the production domain for all players. If you change the variables, redeploy. Keep keys out of VITE_ variables. Use a separate database for preview deployments if needed.

## Private invitations

Enable email/password and anonymous sign-ins. Set Supabase Auth Site URL to your production origin with a trailing slash and allow that URL for sign-in and reset links. Use the default confirmation URL in email templates. Configure SMTP for delivery to external organizers. In Authentication > Providers > Google, add a Google OAuth web client ID and secret, register the callback URL shown by Supabase in Google Cloud, then enable Google. The Google button appears when the provider is enabled. Authentication emails are separate from the player invitation API. Existing installations can keep the same table. For physical row removal, run `grant delete on public.exchanges to service_role;` if needed. With update-only permissions the delete fallback clears the game body and retains a key and revision.

Set these server-only Vercel production variables and redeploy to enable invitation email.

- RESEND_API_KEY — a Resend sending key.
- INVITE_FROM — sender address on your verified domain.
- INVITE_ADMINS — comma-separated approved organizer email addresses.
- INVITE_ORIGIN — production HTTPS origin. Defaults to the Vercel project production URL.

Create a test exchange with three controlled inboxes. Check the provider's delivery logs and inboxes after sending. Email accepted means the provider accepted the request. Private links work independently. Anyone with an unused link can claim it, so share each privately and rotate exposed codes before use.
