import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { buildTrainingData } from "../../scripts/lib/build-training-data.ts";
import { generateMockData } from "../../scripts/mock/generate.ts";
import { publicDataJson } from "../../scripts/lib/publish-training-data.ts";
import { realDataExpiry } from "../../src/lib/expiry.ts";
import { heroFigure } from "../../src/lib/headline.ts";
import type { Totals } from "../../src/lib/stats.ts";
import type { TrainingData } from "../../src/types/training-data.ts";

describe("production data file", () => {
  // Realistic training data from the mock pipeline, with a photo URL added.
  const mock = generateMockData({ endDate: new Date("2026-06-01T00:00:00Z") });
  const source = buildTrainingData(mock.athlete, mock.activities, { source: "strava", generatedAt: new Date() }).trainingData;
  source.athlete.avatarUrl = "https://example.com/me.jpg";
  const published = JSON.parse(publicDataJson(JSON.stringify(source))) as TrainingData;

  it("has no routes", () => {
    expect(source.activities.some((a) => a.route)).toBe(true);
    expect(published.activities.every((a) => a.route === null)).toBe(true);
  });

  it("has no name, photo or Strava ids", () => {
    expect(published.athlete).toMatchObject({ id: 0, firstname: "", lastname: "", avatarUrl: null });
    const json = JSON.stringify(published);
    expect(json).not.toContain(source.athlete.firstname);
    expect(json).not.toContain(source.athlete.lastname);
    expect(json).not.toContain("example.com");
    // Real ids are replaced by n..1, so none can be used as a Strava URL.
    const n = source.activities.length;
    expect(published.activities.map((a) => a.id)).toEqual(Array.from({ length: n }, (_, i) => n - i));
    expect(source.activities.every((a) => a.id > n)).toBe(true); // the mock ids really were different
  });

  it("keeps everything the dashboard needs", () => {
    expect(published.activities.length).toBe(source.activities.length);
    expect(published.activities.map((a) => a.distance)).toEqual(source.activities.map((a) => a.distance));
    expect(published.gear).toEqual(source.gear);
  });

  it("refuses to publish a file it doesn't understand", () => {
    expect(() => publicDataJson(JSON.stringify({ hello: "world" }))).toThrow();
  });

  it("training data files, build output and credentials stay git-ignored", () => {
    const rules = readFileSync(".gitignore", "utf8")
      .split(/\r?\n/)
      .map((l) => l.trim());
    for (const rule of ["public/data/*.json", "dist", ".e2e-dist", ".env.local", ".env"]) expect(rules, rule).toContain(rule);
  });
});

describe("realDataExpiry", () => {
  it("is 7 days after generation for real data, none for mock, immediate if unparseable", () => {
    expect(realDataExpiry({ source: "strava", generatedAt: "2026-01-01T00:00:00Z" })).toBe(Date.parse("2026-01-08T00:00:00Z"));
    expect(realDataExpiry({ source: "mock", generatedAt: "2020-01-01T00:00:00Z" })).toBeNull();
    expect(realDataExpiry({ source: "strava", generatedAt: "garbage" })).toBe(Number.NEGATIVE_INFINITY);
  });
});

describe("heroFigure (time-based sports)", () => {
  const at = (movingTime: number) => heroFigure("other", { movingTime, distance: 0 } as Totals, "metric");
  it.each([
    [60, "1", "minute"],
    [1860, "31", "minutes"],
    [3570, "1", "hour"],
    [3600, "1", "hour"],
    [3779, "1", "hour"],
    [3780, "1.1", "hours"],
  ])("%i s -> %s %s", (seconds, value, unit) => {
    expect(at(seconds)).toEqual({ value, unit });
  });
});
