// The server reads a leading `~/` (or `~\`) as the home directory, so a workspace entry inside a
// folder literally named `~` is opened as `./~/...` and listed as `~/...`.
export function projectPanelPath(path: string): string {
  return path.startsWith("~/") || path.startsWith("~\\") ? `./${path}` : path;
}

export function projectEntryPath(path: string): string {
  return path.startsWith("./~/") || path.startsWith("./~\\") ? path.slice(2) : path;
}

export function projectEntryContains(entry: string, path: string): boolean {
  const file = projectEntryPath(path);
  return file === entry || file.startsWith(`${entry}/`);
}

export function changedProjectEntryPath(
  path: string,
  change: { readonly path: string; readonly newPath: string | null },
): string | null {
  const entry = projectEntryPath(path);
  if (!projectEntryContains(change.path, entry)) return entry;
  return change.newPath === null ? null : change.newPath + entry.slice(change.path.length);
}

export function ancestorDirectories(
  relativePath: string | null | undefined,
): ReadonlyArray<string> {
  if (!relativePath) return [];
  const parts = relativePath.split("/").filter(Boolean);
  const ancestors: string[] = [];
  for (let index = 1; index < parts.length; index += 1) {
    ancestors.push(parts.slice(0, index).join("/"));
  }
  return ancestors;
}
