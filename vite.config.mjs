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
      transformIndexHtml(html, context) {
        return context.server
          ? html.replace("<html ", '<html data-exchange="online" ')
          : html;
      },
    },
  ],
};
