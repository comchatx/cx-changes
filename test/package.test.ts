import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { DefaultResourceLoader, SettingsManager } from "@earendil-works/pi-coding-agent";
import { afterEach, expect, it } from "vitest";
import { TAB } from "../extensions/changes.js";

const ROOT = resolve(fileURLToPath(new URL("..", import.meta.url)));
const manifest = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8")) as { pi: unknown; files: unknown; comchatx: { board: { tab: string; page: string }; parts: Record<string, string>; builds: unknown } };
const scratches: string[] = [];
afterEach(() => { for (const scratch of scratches.splice(0)) rmSync(scratch, { recursive: true, force: true }); });

const walk = (directory: string): string[] => readdirSync(directory, { withFileTypes: true }).flatMap((entry) => (entry.isDirectory() ? walk(join(directory, entry.name)) : [join(directory, entry.name)]));

it("the pinned pi loads the package's one extension, with nothing it could not read", async () => {
  const home = mkdtempSync(join(tmpdir(), "pi-package-"));
  scratches.push(home);
  const agentDir = join(home, "agent");
  const cwd = join(home, "project");
  for (const directory of [agentDir, cwd]) mkdirSync(directory);
  writeFileSync(join(agentDir, "settings.json"), JSON.stringify({ defaultProjectTrust: "always", packages: [ROOT] }));
  const loader = new DefaultResourceLoader({ cwd, agentDir, settingsManager: SettingsManager.create(cwd, agentDir) });
  await loader.reload();
  const { extensions, errors } = loader.getExtensions();
  expect(errors).toEqual([]);
  expect(extensions.map((one) => relative(ROOT, one.resolvedPath))).toEqual([join("extensions", "changes.ts")]);
  expect(manifest.pi).toEqual({ extensions: ["./extensions/changes.ts"] });
});

it("ships its extension, its page, its READMEs and its license, and nothing else", () => {
  const answer = JSON.parse(execFileSync("npm", ["pack", "--dry-run", "--json", "--ignore-scripts"], { cwd: ROOT, encoding: "utf8" })) as { files: { path: string }[] }[] | Record<string, { files: { path: string }[] }>;
  const packed = Array.isArray(answer) ? answer : Object.values(answer);
  const shipped = ["extensions", "page"].flatMap((directory) => walk(join(ROOT, directory)).map((path) => relative(ROOT, path)));
  expect(packed[0]!.files.map((file) => file.path).sort()).toEqual(["LICENSE", "README.md", "README.zh-CN.md", "package.json", ...shipped].sort());
  expect(manifest.files).toEqual(["extensions", "page", "README.zh-CN.md"]);
});

it("declares its tab, places its own part on the tab's page, and names the board it needs", () => {
  const { board, parts, builds } = manifest.comchatx;
  expect(board.tab).toBe(TAB);
  for (const [name, path] of Object.entries(parts)) {
    // The platform hands out only a part whose name begins with its package's.
    expect(name).toMatch(/^cx-changes-/);
    expect(readFileSync(join(ROOT, board.page), "utf8")).toContain(`<${name}></${name}>`);
    expect(readFileSync(join(ROOT, path), "utf8")).toContain(`PART = "${name}"`);
  }
  expect(builds).toEqual(["@comchatx/cx-board"]);
});
