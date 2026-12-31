import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach } from "vitest";

const scratches: string[] = [];
afterEach(() => { for (const scratch of scratches.splice(0)) rmSync(scratch, { recursive: true, force: true }); });

export const scratch = (): string => {
  const directory = mkdtempSync(join(tmpdir(), "pi-package-"));
  scratches.push(directory);
  return directory;
};
