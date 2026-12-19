import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const fixturesDirectory =
  process.env.FIXTURES_DIR ?? join(dirname(fileURLToPath(import.meta.url)), "..", "..", "fixtures");

export function fixtureExists(name: string): boolean {
  return existsSync(join(fixturesDirectory, name));
}

export function loadFixture<T>(name: string): T {
  return JSON.parse(readFileSync(join(fixturesDirectory, name), "utf8")) as T;
}
