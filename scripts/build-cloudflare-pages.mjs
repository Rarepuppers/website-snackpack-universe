import { execFileSync } from "node:child_process";
import { constants } from "node:fs";
import { copyFile, mkdir, rm, stat } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const outputRelative = ".wrangler/pages";
const output = join(root, outputRelative);

// Keep the runtime tree aligned with the GitHub Pages exclusions in _config.yml.
const excludedDirectories = [
  "play/last-bastion/art",
  "play/last-bastion/desktop",
  "play/last-bastion/archive",
  "play/last-bastion/scripts",
  "play/last-bastion/playtest-evidence",
  "play/labs/oven-to-order",
  "play/labs/lilyhook-bay/dev",
  "play/labs/system-beat/dev",
  "scripts",
  "tests",
  "tools",
  "workers",
];
const excludedFiles = new Set(["CNAME", "package.json", "package-lock.json"]);
const trackedFiles = execFileSync("git", ["ls-files", "-z"], { cwd: root, encoding: "utf8" });
const publicFiles = trackedFiles.split("\0").filter((file) => file
  && (file === "_redirects" || !file.split("/").some((part) => part.startsWith(".") || part.startsWith("_")))
  // ShellScene points reviewers to the route list. The Vite project
  // and its source images are already compiled into game-assets/.
  && (!file.startsWith("play/last-bastion/dev/") || file === "play/last-bastion/dev/README.md")
  && !file.startsWith("playwright.")
  && !/^(?:[^/]+|docs\/.*)\.md$/.test(file)
  && !excludedFiles.has(file)
  && !excludedDirectories.some((dir) => file.startsWith(`${dir}/`)));

if (publicFiles.length > 20_000) {
  throw new Error(`Cloudflare Pages file limit exceeded: ${publicFiles.length} files`);
}

await rm(output, { recursive: true, force: true });
await mkdir(output, { recursive: true });
let bytes = 0;
// Share directory creation and bound open files even on a full rebuild.
const directories = new Map();
const pending = publicFiles.values();
async function stage() {
  for (const file of pending) {
    const source = join(root, file);
    const destination = join(output, file);
    const { size } = await stat(source);
    if (size > 25 * 1024 * 1024) {
      throw new Error(`Cloudflare Pages per-file size limit exceeded: ${file}`);
    }
    const dir = dirname(destination);
    if (!directories.has(dir)) directories.set(dir, mkdir(dir, { recursive: true }));
    await directories.get(dir);
    await copyFile(source, destination, constants.COPYFILE_FICLONE);
    bytes += size;
  }
}
await Promise.all(Array.from({ length: 8 }, stage));
console.log(`Prepared ${publicFiles.length} files (${Math.round(bytes / 1e6)} MB) in ${outputRelative}.`);
