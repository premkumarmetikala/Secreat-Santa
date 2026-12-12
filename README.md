# Secret Santa
For an online game with Vercel and Supabase, follow [DEPLOY.md](DEPLOY.md). Use the new publishable and secret keys for that deployment.
## Navigation
Scroll through the film or tap Scroll to move to the next scene. When the box opens, choose an action below the final title. In the standalone HTML choose Play with friends for a one-device draw or Start a sample game for the demo. On the server choose Host an exchange, Join an exchange or My games. Select the snowflake to return to the forest.


## Play with friends

- One device. Open the standalone HTML, scroll to the gift, choose Play with friends, enter at least three names and pass the device in the order shown. Each person hides their match before passing. Remember the name before hiding it. This local mode relies on trust, offers no accounts or recovery, and resets on refresh. Use separate devices for private server-backed sessions.
- Same trusted Wi-Fi. On a Mac with Node 24, open Start.command or run the command below. Allow incoming connections on your private network if macOS asks. Choose Host an exchange, then Copy invite link. Keep your Mac awake and the server running. Each guest opens the link in their own browser. This LAN mode uses unencrypted HTTP. Avoid public networks. If multiple network addresses appear, select the Wi-Fi address. If automatic detection fails, run LAN_IP="$(ipconfig getifaddr en0)" node server.mjs with the correct network interface.
- Separate networks. Host the Node service behind HTTPS. GitHub Pages only serves static files.

## Start on macOS, Windows or Linux
Use Node.js 24. In Terminal, enter the extracted folder and run

    node server.mjs

Open http://localhost:3000 in your browser. No package install is required for the prebuilt SQLite edition. Keep the server running. Stop with Control+C. Restart in the same folder to keep games. The DB environment variable selects a persistent SQLite path (default games.sqlite). Keep it private. Open dist/index.html directly for a sample or shared-device draw.

For a local test use separate browser profiles. For friends outside your network deploy this folder to a Node host with HTTPS and a persistent volume or Supabase. Start with node server.mjs, using the host's PORT. Open the shared address before copying links. Localhost links work only on the host machine. Restrict network access when testing. Serve only through the Node server, never expose the project directory.

## Supabase
Use a fresh Supabase project. Enable anonymous sign-ins in Auth. Run schema.sql once in SQL Editor. Run npm ci in this folder. Set these server environment variables in the host's secret settings before startup.

- SUPABASE_URL
- SUPABASE_PUBLIC_KEY (publishable or anon key)
- SUPABASE_SERVICE_KEY (service role key for the Node server only)

The browser authenticates through Supabase. The Node API validates the user token, authorizes membership and returns filtered game data. The table has RLS enabled with no client access. Compare-and-swap revision checks protect against simultaneous edits. Local games and Supabase games are separate. Choose your backend before inviting friends. For public use configure rate limiting at your HTTPS proxy, backups and data retention. Test anonymous sign-in and permissions in the target project before use.

## Playing
- Host counts as one. Add guests to reserve names, then use mail buttons to review and send individual invitations in your email app. Personal links are single-use bearer invitations. Email ownership is not verified. A general group link or code allows anyone holding it to join under an unreserved name before the draw. Share privately.
- Reopen through My games in the original browser profile. Clearing site data, using private windows or changing devices can lose access. No account recovery. Each browser profile is one identity. Do not share profiles. Game operators with database access can read game data.
- Three joined players unlock the draw. Joining implies ready. The host starts one irreversible draw and everyone opens their own present. The server securely shuffles a single cycle. Boxes reveal the same match on replay. As in any three-person exchange, players can infer other pairs by elimination.
- Lobby updates every five seconds. Wishes are visible to the assigned giver. Incoming notes omit sender details. Gift progress is private. The celebration unlocks at local midnight on the selected day. The demo simulates players and resets on exit.

## Development
Run npm ci, npm run build, npm test, then npm start. Restart after rebuilding. Tests use an isolated in-memory database on port 3899. For the browser smoke test run npx playwright install chromium and start a separate server on port 3222, then run node flow.mjs.

The interface uses React, TypeScript, Tailwind, shadcn/ui Button (adapted from shadcn-ui/ui under MIT), Radix Dialog, Lucide, Framer Motion, canvas-confetti, Manrope and Cormorant Garamond. The scroll sequence uses 192 WebP frames extracted from the supplied clip. Font licenses enclosed.

## Development and preview

After npm ci, npm run dev starts Vite with the game API. Run npm run build and npm run preview for the same API with the production build. Use node server.mjs for hosting. Serve the page and both /config and /api routes from that same Node service. A static HTTP server or downloaded HTML supports the sample and shared-device draw.

The app checks response bodies before using them. A missing configuration response and a lost creation response each get one retry. A random request ID is bound to the host identity so retrying an unchanged submission in the same session returns the saved exchange. The browser test simulates both failures. Avoid clearing site data while a game is active.
