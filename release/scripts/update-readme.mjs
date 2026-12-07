import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { parse } from "yaml";

const defaultPatches = new URL("../../patches/", import.meta.url);
const start = "<!-- BEGIN GENERATED FEATURES -->";
const end = "<!-- END GENERATED FEATURES -->";

export function featureList(linkBase, patches = defaultPatches) {
  return readdirSync(patches, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && entry.name !== "00_gcode")
    .map((entry) => entry.name)
    .sort()
    .map((name) => {
      const path = `${name}/README.md`;
      const source = readFileSync(new URL(path, patches), "utf8");
      const frontMatter = /^---\r?\n([\s\S]*?)\r?\n---\r?\n/.exec(source);
      if (!frontMatter) throw new Error(`Expected YAML front matter in patches/${path}.`);

      const metadata = parse(frontMatter[1]);
      for (const field of ["title", "summary", "branch"]) {
        if (typeof metadata?.[field] !== "string" || !metadata[field].trim() || /[\r\n]/.test(metadata[field])) {
          throw new Error(`Expected a one-line ${field} in patches/${path}.`);
        }
      }
      if (!source.slice(frontMatter[0].length).trim()) {
        throw new Error(`Expected a patch description in patches/${path}.`);
      }
      return `- **[${metadata.title.trim()}](${linkBase}patches/${path})**: ${metadata.summary.trim()}`;
    })
    .join("\n");
}

export function updateReadme(current, linkBase, patches) {
  const startIndex = current.indexOf(start);
  const endIndex = current.indexOf(end);
  if (startIndex < 0 || endIndex < startIndex) {
    throw new Error("README.md is missing the generated feature list markers.");
  }
  const generated = [start, featureList(linkBase, patches), end].join("\n\n");
  return current.slice(0, startIndex) + generated + current.slice(endIndex + end.length);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  // The release layer writes main's feature list with --readme, --patches, and an absolute --link-base,
  // because main does not carry the patch READMEs.
  const { values } = parseArgs({
    options: {
      check: { type: "boolean", default: false },
      readme: { type: "string" },
      patches: { type: "string" },
      "link-base": { type: "string", default: "" },
    },
  });
  const readme = values.readme ? pathToFileURL(resolve(values.readme)) : new URL("../../README.md", import.meta.url);
  const patches = values.patches ? pathToFileURL(`${resolve(values.patches)}/`) : defaultPatches;
  const current = readFileSync(readme, "utf8");
  const updated = updateReadme(current, values["link-base"], patches);
  if (values.check) {
    if (updated !== current) {
      console.error("README.md feature list is stale. Run npm run readme.");
      process.exitCode = 1;
    }
  } else if (updated !== current) {
    writeFileSync(readme, updated);
  }
}
