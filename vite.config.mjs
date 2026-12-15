import tailwind from "@tailwindcss/vite";
import { readFileSync } from "node:fs";
async function connect(server, preview = false) {
  const { handleGame, markServer } = await import(
    new URL("./server.mjs", import.meta.url).href
  );
  server.middlewares.use((req, res, next) => {
    if (req.url === "/api" || req.url === "/config")
      return handleGame(req, res);
    if (preview && ["/", "/index.html"].includes(req.url.split("?")[0])) {
      res.setHeader("Content-Type", "text/html; charset=utf-8");
      return res.end(markServer(readFileSync("dist/index.html", "utf8")));
    }
    next();
  });
}
export default {
  build: {
    sourcemap: true,
    rollupOptions: {
      output: {
        manualChunks: {
          motion: ["framer-motion"],
          radix: ["@radix-ui/react-dialog"],
        },
      },
    },
  },
  server: {
    fs: {
      deny: [
        ".env",
        ".env.*",
        "*.{crt,pem}",
        "**/.git/**",
        "**/*.sqlite*",
        "**/*.db*",
      ],
    },
  },
  plugins: [
    tailwind(),
    {
      name: "game-api",
      configureServer: (server) => connect(server),
      configurePreviewServer: (server) => connect(server, true),
      transformIndexHtml: {
        order: "post",
        handler(html, context) {
          if (context.server) {
            return html.replace("<html ", '<html data-exchange="online" ');
          }
          const fontPreloads = Object.keys(context.bundle || {})
            .filter((f) =>
              /cormorant-garamond-latin-500-(normal|italic).*\.woff2$/.test(f),
            )
            .map(
              (f) =>
                `<link rel="preload" as="font" type="font/woff2" crossorigin href="/${f}" />`,
            )
            .join("");
          return html
            .replace(
              /<link rel="stylesheet"([^>]*href="([^"]+)")[^>]*>/g,
              '<link rel="preload" as="style"$1 onload="this.onload=null;this.rel=\'stylesheet\'" /><noscript><link rel="stylesheet"$1 /></noscript>',
            )
            .replace("</head>", `${fontPreloads}</head>`);
        },
      },
    },
  ],
};
