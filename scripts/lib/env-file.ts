import { chmodSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { parseEnv as nodeParseEnv } from "node:util";

/**
 * Set KEY=value lines in a dotenv file and append missing keys. Other lines
 * are preserved. The file is restricted to the current user.
 *
 * Which line gets replaced: the LAST active assignment (with or without
 * `export`), because that is the one parseEnv reads; if there is none, the
 * first commented-out one ("# KEY="); otherwise the key is appended.
 */
export function upsertEnvFile(path: string, values: Record<string, string>): void {
  for (const [key, value] of Object.entries(values)) {
    if (!/^[A-Z_][A-Z0-9_]*$/.test(key)) throw new Error(`Invalid env key: ${key}`);
    // Never overwrite a setting with nothing (e.g. a missing token as "undefined").
    if (typeof value !== "string" || value === "" || value === "undefined") {
      throw new Error(`Refusing to write an empty value for ${key}`);
    }
    if (/[\r\n]/.test(value)) throw new Error(`Env value for ${key} contains a newline`);
  }
  const original = existsSync(path) ? readFileSync(path, "utf8") : "";
  const out = original.length ? original.split(/\r?\n/) : [];

  for (const [key, value] of Object.entries(values)) {
    const active = new RegExp(`^\\s*(export\\s+)?${key}\\s*=`);
    const commented = new RegExp(`^\\s*#\\s*(export\\s+)?${key}\\s*=`);
    let target = out.findLastIndex((l) => active.test(l));
    if (target === -1) target = out.findIndex((l) => commented.test(l));
    if (target === -1) {
      // Drop trailing empty lines so appends don't leave gaps.
      while (out.length && out[out.length - 1] === "") out.pop();
      out.push(`${key}=${value}`);
    } else {
      const exported = /^\s*#?\s*export\s/.test(out[target]!);
      out[target] = `${exported ? "export " : ""}${key}=${value}`;
    }
  }

  while (out.length && out[out.length - 1] === "") out.pop();
  writeFileSync(path, `${out.join("\n")}\n`, { mode: 0o600 });
  chmodSync(path, 0o600);
}

/** Load .env then .env.local into process.env without overriding real env vars. */
export function loadEnvFiles(dir: string): string[] {
  const loaded: string[] = [];
  const preset = new Set(Object.keys(process.env));
  for (const name of [".env.local", ".env"]) {
    const path = `${dir}/${name}`;
    if (!existsSync(path)) continue;
    const parsed = parseEnv(readFileSync(path, "utf8"));
    for (const [k, v] of Object.entries(parsed)) {
      // Precedence: real environment > .env.local > .env
      if (!preset.has(k) && process.env[k] === undefined) process.env[k] = v;
    }
    loaded.push(name);
  }
  return loaded;
}

/**
 * Parse dotenv text with Node's built-in parser (quotes, `export`, comments).
 * Note: an unquoted `#` starts a comment even mid-value (`A=a#b` is "a");
 * quote values that contain one.
 */
export function parseEnv(text: string): Record<string, string> {
  return nodeParseEnv(text) as Record<string, string>;
}
