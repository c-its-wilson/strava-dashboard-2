/**
 * One-time helper to authorise this app with your Strava account and save a
 * refresh token to .env.local.
 *
 *   1. Create an app at https://www.strava.com/settings/api
 *      (Authorization Callback Domain: localhost)
 *   2. Put STRAVA_CLIENT_ID and STRAVA_CLIENT_SECRET in .env.local
 *   3. npm run strava:auth  -> open the printed URL, click Authorize
 *
 * Requested scopes: read, profile:read_all (gear), activity:read (Everyone +
 * Followers activities; never "Only You", never privacy-zone data).
 */
import { randomBytes } from "node:crypto";
import { createServer } from "node:http";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { loadEnvFiles, upsertEnvFile } from "./lib/env-file.ts";
import { checkTokens, strava } from "./lib/strava-client.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const ENV_LOCAL = join(ROOT, ".env.local");
const HOST = "127.0.0.1"; // Strava whitelists localhost and 127.0.0.1 redirect URIs
const SCOPES = ["read", "profile:read_all", "activity:read"];
const TIMEOUT_MS = 5 * 60_000;

loadEnvFiles(ROOT);
const PORT = Number(process.env.STRAVA_AUTH_PORT || 8723);
if (!Number.isInteger(PORT) || PORT < 1 || PORT > 65535) {
  console.error(`✗ STRAVA_AUTH_PORT must be a port number (got "${process.env.STRAVA_AUTH_PORT}").`);
  process.exit(1);
}
const REDIRECT_URI = `http://${HOST}:${PORT}/callback`;
const clientId = process.env.STRAVA_CLIENT_ID?.trim();
const clientSecret = process.env.STRAVA_CLIENT_SECRET?.trim();

if (!clientId || !clientSecret) {
  console.error(
    [
      "✗ STRAVA_CLIENT_ID and STRAVA_CLIENT_SECRET are not set.",
      "",
      "  1. Create an API application at https://www.strava.com/settings/api",
      "     - Authorization Callback Domain: localhost",
      "  2. Copy .env.example to .env.local and fill in the Client ID and Client Secret",
      "  3. Run `npm run strava:auth` again",
    ].join("\n"),
  );
  process.exit(1);
}

strava.config({ client_id: clientId, client_secret: clientSecret, redirect_uri: REDIRECT_URI });
const state = randomBytes(16).toString("hex");
// "force" always shows the permission screen (Strava's docs: "force" or "auto");
// strava-v3's types only list "prompt" | "auto".
const authorizeUrl = strava.oauth.getRequestAccessURL({
  scope: SCOPES.join(","),
  state,
  approval_prompt: "force" as "auto",
});

const server = createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", `http://${HOST}:${PORT}`);
  if (url.pathname !== "/callback") {
    res.writeHead(404).end("Not found");
    return;
  }
  const reply = (status: number, title: string, body: string) => {
    res.writeHead(status, { "Content-Type": "text/html; charset=utf-8" });
    res.end(
      `<!doctype html><meta charset="utf-8"><title>${escapeHtml(title)}</title>` +
        `<body style="font:16px system-ui;max-width:36rem;margin:4rem auto;padding:0 1rem">` +
        `<h1>${escapeHtml(title)}</h1><p>${escapeHtml(body)}</p></body>`,
    );
  };

  if (url.searchParams.get("state") !== state) {
    reply(400, "State mismatch", "This callback did not come from the authorisation link printed in your terminal.");
    return;
  }
  const error = url.searchParams.get("error");
  if (error) {
    reply(400, "Authorisation cancelled", `Strava said: ${error}. You can close this tab and run the command again.`);
    finish(1, `✗ Authorisation was not granted (${error}).`);
    return;
  }
  const code = url.searchParams.get("code");
  if (!code) {
    reply(400, "Missing code", "Strava did not return an authorisation code.");
    return;
  }

  // Users can untick permissions on Strava's consent screen; check what was granted.
  const scopeParam = url.searchParams.get("scope");
  const granted = new Set((scopeParam ?? "").split(/[ ,]+/).filter(Boolean));
  const missing = scopeParam === null ? [] : SCOPES.filter((s) => !granted.has(s));

  try {
    const token = checkTokens(await strava.oauth.getToken(code));
    upsertEnvFile(ENV_LOCAL, { STRAVA_REFRESH_TOKEN: token.refresh_token });
    const who = token.athlete ? `${token.athlete.firstname} ${token.athlete.lastname}`.trim() : "your account";
    reply(200, "Connected ✓", `Authorised as ${who}. You can close this tab.`);
    const lines = [`✓ Authorised as ${who}. Saved STRAVA_REFRESH_TOKEN to .env.local.`];
    if (missing.length) {
      lines.push(
        `⚠ These permissions were not granted: ${missing.join(", ")}. ` +
          (missing.includes("activity:read")
            ? "Activities can't be read without activity:read - run this again and leave every box ticked."
            : "Gear (shoes/bikes) won't be available without profile:read_all."),
      );
    }
    lines.push("  Next: `npm run sync` (or just `npm run dev`) to pull your real data.");
    finish(missing.includes("activity:read") ? 1 : 0, lines.join("\n"));
  } catch (err) {
    reply(500, "Something went wrong", err instanceof Error ? err.message : String(err));
    finish(1, `✗ ${err instanceof Error ? err.message : String(err)}`);
  }
});

server.on("error", (err: NodeJS.ErrnoException) => {
  if (err.code === "EADDRINUSE") {
    console.error(`✗ Port ${PORT} is in use. Set STRAVA_AUTH_PORT to another port and try again.`);
  } else {
    console.error(`✗ ${err.message}`);
  }
  process.exit(1);
});

server.listen(PORT, HOST, () => {
  console.log(
    [
      "Open this URL in your browser and click Authorize:",
      "",
      `  ${authorizeUrl}`,
      "",
      `Waiting for Strava to redirect to ${REDIRECT_URI} … (Ctrl+C to cancel)`,
    ].join("\n"),
  );
});

const timer = setTimeout(() => finish(1, "✗ Timed out waiting for authorisation."), TIMEOUT_MS);

function finish(code: number, msg: string) {
  clearTimeout(timer);
  (code === 0 ? console.log : console.error)(msg);
  process.exitCode = code;
  server.close();
  // Give the browser a moment to receive the response before dropping connections.
  setTimeout(() => server.closeAllConnections(), 500).unref();
}

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}
