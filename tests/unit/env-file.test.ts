import { mkdtempSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { parseEnv, upsertEnvFile } from "../../scripts/lib/env-file.ts";

function tmp(content?: string) {
  const dir = mkdtempSync(join(tmpdir(), "envtest-"));
  const path = join(dir, ".env.local");
  if (content !== undefined) writeFileSync(path, content);
  return path;
}

describe("env file", () => {
  it("creates a new file with owner-only permissions", () => {
    const p = tmp();
    upsertEnvFile(p, { STRAVA_REFRESH_TOKEN: "abc" });
    expect(readFileSync(p, "utf8")).toBe("STRAVA_REFRESH_TOKEN=abc\n");
    if (process.platform !== "win32") expect(statSync(p).mode & 0o777).toBe(0o600);
  });

  it("replaces existing keys and keeps everything else", () => {
    const p = tmp("# my settings\nSTRAVA_CLIENT_ID=1\nSTRAVA_REFRESH_TOKEN=old\nOTHER=x\n");
    upsertEnvFile(p, { STRAVA_REFRESH_TOKEN: "new" });
    expect(readFileSync(p, "utf8")).toBe("# my settings\nSTRAVA_CLIENT_ID=1\nSTRAVA_REFRESH_TOKEN=new\nOTHER=x\n");
  });

  it("fills a commented-out placeholder when there is no active assignment", () => {
    const p = tmp("STRAVA_CLIENT_ID=1\n# STRAVA_REFRESH_TOKEN=\n");
    upsertEnvFile(p, { STRAVA_REFRESH_TOKEN: "tok" });
    expect(readFileSync(p, "utf8")).toBe("STRAVA_CLIENT_ID=1\nSTRAVA_REFRESH_TOKEN=tok\n");
  });

  it("rejects values that would inject extra lines", () => {
    expect(() => upsertEnvFile(tmp(), { STRAVA_REFRESH_TOKEN: "a\nEVIL=1" })).toThrow();
  });

  it("strips quotes from a quoted value followed by a comment", () => {
    expect(parseEnv('F="abc" # my secret\nG="a # b"\n')).toEqual({ F: "abc", G: "a # b" });
  });

  it("parses quotes, comments and export prefixes", () => {
    expect(parseEnv("A=1\n# c\nexport B=\"two words\"\nC='x#y'\nD=val # comment\nE=\n")).toEqual({
      A: "1",
      B: "two words",
      C: "x#y",
      D: "val",
      E: "",
    });
  });

  it("treats an unquoted value that is only a comment as empty", () => {
    // Node's parser: an unquoted # always starts a comment, even mid-value.
    expect(parseEnv("A= # paste token here\nB=#x\nC=foo # c\nD=a#b\nE='a#b'")).toEqual({
      A: "",
      B: "",
      C: "foo",
      D: "a",
      E: "a#b",
    });
  });

  it("updates the assignment that is actually read when a key appears twice", () => {
    const p = tmp("STRAVA_REFRESH_TOKEN=\nSTRAVA_REFRESH_TOKEN=old\n");
    upsertEnvFile(p, { STRAVA_REFRESH_TOKEN: "new" });
    expect(parseEnv(readFileSync(p, "utf8")).STRAVA_REFRESH_TOKEN).toBe("new");
  });

  it("updates an export line in place", () => {
    const p = tmp("# STRAVA_REFRESH_TOKEN=\nexport STRAVA_REFRESH_TOKEN=old\n");
    upsertEnvFile(p, { STRAVA_REFRESH_TOKEN: "new" });
    expect(readFileSync(p, "utf8")).toBe("# STRAVA_REFRESH_TOKEN=\nexport STRAVA_REFRESH_TOKEN=new\n");
  });

  it("never overwrites a value with nothing", () => {
    const p = tmp("STRAVA_REFRESH_TOKEN=good\n");
    for (const bad of ["", "undefined", undefined as unknown as string]) {
      expect(() => upsertEnvFile(p, { STRAVA_REFRESH_TOKEN: bad })).toThrow(/empty value/);
    }
    expect(readFileSync(p, "utf8")).toBe("STRAVA_REFRESH_TOKEN=good\n");
  });
});
