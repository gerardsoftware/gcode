import type { ServerConfig } from "@t3tools/contracts/server";
import type { EnvironmentId } from "@t3tools/contracts/baseSchemas";
import { REMOTE_CAPABLE_EDITOR_IDS, type EditorId } from "@t3tools/contracts/editor";
import * as Atom from "effect/reactivity/Atom";

import { desktopWslTargetAtom } from "../connection/desktopWslTarget";

// Windows WSL and SSH share the host probe. Only SSH can assume an unprobed VS Code URL handler.
export const desktopEditorsAtom = Atom.make((get): readonly EditorId[] => {
  window.desktopBridge?.probeRemoteEditors?.().then(
    (ids) => get.setSelf(ids.filter((id) => REMOTE_CAPABLE_EDITOR_IDS.includes(id))),
    () => undefined,
  );
  return [];
}).pipe(Atom.keepAlive, Atom.withLabel("desktop-editors"));

export function withDesktopEditors(
  configValue: (id: EnvironmentId | null) => Atom.Atom<ServerConfig | null>,
) {
  return Atom.family((id: EnvironmentId | null) =>
    Atom.make((get): ServerConfig | null => {
      const config = get(configValue(id));
      if (!config || !get(desktopWslTargetAtom(id)) || !window.desktopBridge?.openWslEditor)
        return config;

      const available = new Set(config.availableEditors);
      for (const editor of get(desktopEditorsAtom)) {
        if (editor === "vscode" || editor === "vscode-insiders") available.add(editor);
      }
      available.add("file-manager");
      return {
        ...config,
        availableEditors: [...available],
        shellRevealInFileManager: true,
        shellRevealInFileManagerKind: "file-explorer",
      };
    }).pipe(Atom.withLabel(`editor-config:${id}`)),
  );
}
