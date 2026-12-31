import type { EnvironmentId } from "@t3tools/contracts/baseSchemas";
import type { DesktopWslTarget } from "@t3tools/contracts/ipc";
import { formatFilePathPosition, type FilePathPosition } from "@t3tools/shared/fileLinks";
import { getMessages, msg } from "gt-react";

import { writeTextToClipboard } from "../hooks/useCopyToClipboard";
import { toastManager } from "../components/ui/toast";
import { appAtomRegistry } from "../rpc/atomRegistry";
import { resolveWslProjectSelection, type WslProjectSelection } from "../wslPaths";
import { environmentCatalog } from "./catalog";
import { readDesktopWslTarget } from "./desktopWslTarget";

export function readWslProjectSelection(path: string): WslProjectSelection<EnvironmentId> | null {
  const ids = appAtomRegistry.get(environmentCatalog.catalogValueAtom).entries.keys();
  return resolveWslProjectSelection(
    path,
    Array.from(ids).flatMap((environmentId) => {
      const wsl = readDesktopWslTarget(environmentId);
      return wsl ? [{ ...wsl, environmentId }] : [];
    }),
  );
}

export async function copyWslPath(
  target: DesktopWslTarget,
  input: string | FilePathPosition,
  windows: boolean,
) {
  try {
    // A literal Linux filename can end in ":12". Only a link provides a source position.
    const file = typeof input === "string" ? { path: input } : input;
    const path = windows ? await window.desktopBridge?.toWindowsPath(target, file.path) : file.path;
    if (!path)
      throw new Error((await getMessages())(msg("The file is unavailable on this computer.")));
    await writeTextToClipboard(formatFilePathPosition({ ...file, path }));
  } catch (error) {
    const m = await getMessages();
    toastManager.add({
      type: "error",
      title: m(msg("Failed to copy path")),
      description: error instanceof Error ? error.message : m(msg("An error occurred.")),
    });
  }
}
