/**
 * MSW request handlers that emulate the parts of the Strava API this project
 * uses. Shared by the unit tests and by `npm run sync` in mock mode, so mock
 * data flows through exactly the same client and data-building code as real data.
 */
import { http, HttpResponse } from "msw/http";
import type { MockData } from "./generate.ts";

export const MOCK_CREDENTIALS = {
  clientId: "12345",
  clientSecret: "mock-client-secret",
  refreshToken: "mock-refresh-token",
} as const;

/** The hosts strava-v3 talks to (fixed by the package). */
const API_BASE = "https://www.strava.com/api/v3";
const OAUTH_BASE = "https://www.strava.com/oauth";

export interface MockServerOptions {
  /** Return a new refresh token on refresh (Strava may do this). */
  rotateRefreshToken?: boolean;
  /** Scope granted to the token. Default "activity:read" (hides Only You activities). */
  scope?: "activity:read" | "activity:read_all";
  /** Respond 429 to every API request. */
  rateLimited?: boolean;
}

export function createStravaHandlers(data: MockData, options: MockServerOptions = {}) {
  let validRefreshToken: string = MOCK_CREDENTIALS.refreshToken;
  let rotation = 0;
  const scope = options.scope ?? "activity:read";
  const issuedAccessTokens = new Set<string>();
  let readUsage15 = 0;
  let readUsageDay = 0;

  const rateHeaders = () => ({
    "X-RateLimit-Limit": "200,2000",
    "X-RateLimit-Usage": `${readUsage15},${readUsageDay}`,
    "X-ReadRateLimit-Limit": "100,1000",
    "X-ReadRateLimit-Usage": `${readUsage15},${readUsageDay}`,
  });

  function authorise(request: Request): Response | null {
    readUsage15++;
    readUsageDay++;
    if (options.rateLimited) {
      return HttpResponse.json(
        { message: "Rate Limit Exceeded", errors: [{ resource: "Application", code: "exceeded", field: "rate limit" }] },
        { status: 429, headers: rateHeaders() },
      );
    }
    const auth = request.headers.get("authorization") ?? "";
    const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
    if (!issuedAccessTokens.has(token)) {
      return HttpResponse.json(
        { message: "Authorization Error", errors: [{ resource: "Athlete", field: "access_token", code: "invalid" }] },
        { status: 401, headers: rateHeaders() },
      );
    }
    return null;
  }

  return [
    http.post(`${OAUTH_BASE}/token`, async ({ request }) => {
      // strava-v3 sends the parameters in the query string; accept a form body too.
      const form = new URLSearchParams(new URL(request.url).search);
      for (const [k, v] of new URLSearchParams(await request.text())) form.set(k, v);
      if (form.get("client_id") !== MOCK_CREDENTIALS.clientId || form.get("client_secret") !== MOCK_CREDENTIALS.clientSecret) {
        return HttpResponse.json(
          { message: "Bad Request", errors: [{ resource: "Application", field: "client_id", code: "invalid" }] },
          { status: 400 },
        );
      }
      if (form.get("grant_type") !== "refresh_token" || form.get("refresh_token") !== validRefreshToken) {
        return HttpResponse.json(
          { message: "Bad Request", errors: [{ resource: "RefreshToken", field: "refresh_token", code: "invalid" }] },
          { status: 400 },
        );
      }
      if (options.rotateRefreshToken) {
        rotation++;
        validRefreshToken = `${MOCK_CREDENTIALS.refreshToken}-r${rotation}`;
      }
      const accessToken = `mock-access-${issuedAccessTokens.size + 1}`;
      issuedAccessTokens.add(accessToken);
      return HttpResponse.json({
        token_type: "Bearer",
        access_token: accessToken,
        expires_at: Math.floor(Date.now() / 1000) + 21_600,
        expires_in: 21_600,
        refresh_token: validRefreshToken,
      });
    }),

    http.get(`${API_BASE}/athlete`, ({ request }) => {
      const denied = authorise(request);
      if (denied) return denied;
      return HttpResponse.json(data.athlete, { headers: rateHeaders() });
    }),

    http.get(`${API_BASE}/athlete/activities`, ({ request }) => {
      const denied = authorise(request);
      if (denied) return denied;
      const url = new URL(request.url);
      const page = Math.max(1, Number(url.searchParams.get("page") ?? "1") || 1);
      const perPage = Math.min(200, Math.max(1, Number(url.searchParams.get("per_page") ?? "30") || 30));
      const after = url.searchParams.get("after");
      const before = url.searchParams.get("before");

      let list = data.activities;
      if (after !== null) list = list.filter((a) => Date.parse(a.start_date) / 1000 > Number(after));
      if (before !== null) list = list.filter((a) => Date.parse(a.start_date) / 1000 < Number(before));

      // Paginate first, then hide "Only You" activities when the token lacks
      // activity:read_all. This is how the real API produces short non-final
      // pages, which is why clients must page until an empty response.
      const pageItems = list.slice((page - 1) * perPage, page * perPage);
      const visible = scope === "activity:read_all" ? pageItems : pageItems.filter((a) => a.private !== true);
      return HttpResponse.json(visible, { headers: rateHeaders() });
    }),
  ];
}
