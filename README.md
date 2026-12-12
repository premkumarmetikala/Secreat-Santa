# Secret Santa
For an online game with Vercel and Supabase, follow [DEPLOY.md](DEPLOY.md). Use the new publishable and secret keys for that deployment.
## Navigation
Scroll to the closed gift. Use Admin access to organize or enter a private code to open your gift.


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
Add three or more players, including the organizer only if playing. Lock the roster once. Share one private link per person or configure email using DEPLOY.md. Open the gift in a regular browser and keep its site data to access the saved match. Run node managed-test.mjs for the private invitation tests.

## Development
Run npm ci, npm run build, npm test, then npm start. Restart after rebuilding. Tests use an isolated in-memory database on port 3899. For the browser smoke test run npx playwright install chromium and start a separate server on port 3222, then run node flow.mjs.

The interface uses React, TypeScript, Tailwind, shadcn/ui Button (adapted from shadcn-ui/ui under MIT), Radix Dialog, Lucide, Framer Motion, canvas-confetti, Manrope and Cormorant Garamond. The scroll sequence uses 192 WebP frames extracted from the supplied clip. Font licenses enclosed.

## Development and preview

After npm ci, npm run dev starts Vite with the game API. Run npm run build and npm run preview for the same API with the production build. Use node server.mjs for hosting. Serve the page and both /config and /api routes from that same Node service. A static HTTP server or downloaded HTML supports the sample and shared-device draw.

## Film and design
The hosted player loads eight-frame sections from public/film on demand. Each contains consecutive 1920 × 1080 RIFF WebPs at 16 frames per second, encoded from the supplied 24 fps original at quality 89. Keep the 192-frame timeline aligned with film.bin, the embedded offline and network fallback. Frame 110 is the closed box.

The project uses the Apple Design and Design Taste Frontend skills. The Taste skill is pinned in skills-lock.json. Run `npx skills add Leonxlnx/taste-skill --skill design-taste-frontend -y` to install its local design toolkit on a new checkout.
