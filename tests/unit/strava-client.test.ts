import { setupServer } from "msw/node";
import { http, HttpResponse } from "msw/http";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { checkTokens, listAllActivities, strava } from "../../scripts/lib/strava-client.ts";
import { generateMockData } from "../../scripts/mock/generate.ts";
import { createStravaHandlers, MOCK_CREDENTIALS, type MockServerOptions } from "../../scripts/mock/handlers.ts";

const data = generateMockData({ endDate: new Date("2025-06-15T12:00:00Z"), years: 2 });
const server = setupServer();

beforeAll(() => server.listen({ onUnhandledFrame: "error" }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

function use(options: MockServerOptions = {}) {
  server.use(...createStravaHandlers(data, options));
}

/** The same calls sync.ts makes. */
async function connect(refreshToken: string = MOCK_CREDENTIALS.refreshToken) {
  strava.config({ client_id: MOCK_CREDENTIALS.clientId, client_secret: MOCK_CREDENTIALS.clientSecret });
  const token = await strava.oauth.refreshToken(refreshToken);
  return { token, client: new strava.client(token.access_token) };
}

describe("strava-v3 against the mock Strava API", () => {
  it("refreshes the token and fetches the athlete with it", async () => {
    let auth: string | null = null;
    server.use(
      http.get("https://www.strava.com/api/v3/athlete", ({ request }) => {
        auth = request.headers.get("authorization");
        return HttpResponse.json(data.athlete);
      }),
      ...createStravaHandlers(data),
    );
    const { client } = await connect();
    const athlete = await client.athlete.get({});
    expect(athlete.id).toBe(data.athlete.id);
    expect(auth).toMatch(/^Bearer mock-access-\d+$/);
  });

  it("reports a rotated refresh token", async () => {
    use({ rotateRefreshToken: true });
    const { token } = await connect();
    expect(token.refresh_token).toBe("mock-refresh-token-r1");
  });

  it("refuses a token response without both tokens", async () => {
    for (const body of [
      { access_token: "a" },
      { refresh_token: "r" },
      { access_token: "", refresh_token: "r" },
      "<html>login</html>",
    ]) {
      server.use(http.post("https://www.strava.com/oauth/token", () => HttpResponse.json(body)));
      strava.config({ client_id: MOCK_CREDENTIALS.clientId, client_secret: MOCK_CREDENTIALS.clientSecret });
      const token = await strava.oauth.refreshToken(MOCK_CREDENTIALS.refreshToken);
      expect(() => checkTokens(token)).toThrow(/nothing was saved/);
    }
    expect(checkTokens({ access_token: "a", refresh_token: "r" })).toEqual({ access_token: "a", refresh_token: "r" });
  });

  it("rejects an invalid refresh token with its HTTP status", async () => {
    use();
    await expect(connect("nope")).rejects.toMatchObject({ statusCode: 400 });
  });
});

describe("listAllActivities", () => {
  it("pages until an empty page even when pages come back short", async () => {
    use(); // activity:read scope hides Only You activities after paginating
    const { client } = await connect();
    const pages: string[] = [];
    const acts = await listAllActivities(client, (msg) => pages.push(msg));
    const visible = data.activities.filter((a) => a.private !== true);
    expect(data.activities.length).toBeGreaterThan(200); // multiple pages
    expect(acts).toHaveLength(visible.length);
    expect(new Set(acts.map((a) => a.id)).size).toBe(acts.length);
    expect(pages).toHaveLength(Math.ceil(data.activities.length / 200));
  });

  it("returns Only You activities when the token has activity:read_all", async () => {
    use({ scope: "activity:read_all" });
    const { client } = await connect();
    expect(await listAllActivities(client)).toHaveLength(data.activities.length);
  });

  it("surfaces rate limiting as HTTP 429", async () => {
    use({ rateLimited: true });
    const { client } = await connect();
    await expect(listAllActivities(client)).rejects.toMatchObject({ statusCode: 429 });
  });
});
