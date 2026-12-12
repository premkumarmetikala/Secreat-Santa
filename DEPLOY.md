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

## Check before inviting friends
- Visit /api/config on your production domain. Expect mode supabase, the URL and the publishable key. A configuration error means that you need to check the names, environment scope and values and redeploy.
- Scroll to the open gift. Choose Host an exchange. Create a test game and share its link with two other devices or independent browser profiles. Verify that all three appear, then draw and check one private reveal per player. Use the same browser and domain to return. Clearing site data loses access.
- If only the offline options appear, check the deployed branch, build command and root directory. If the app says anonymous sign-in is unavailable, check Authentication settings and limits. If a database operation fails, check the SQL migration, table permissions and Vercel function logs.
- Only share links with intended guests. Before a broad public launch, configure abuse protection and rate limits for anonymous sign-ins and game requests. The app does not include a CAPTCHA widget. Keep the app small and invitation-based until you add one if required.
