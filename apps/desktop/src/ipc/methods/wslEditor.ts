import { EDITORS, type LaunchEditorInput } from "@t3tools/contracts/editor";
import { DesktopWslEditorInput } from "@t3tools/contracts/ipc";
import * as HostProcess from "@t3tools/shared/HostProcess";
import { resolveEditorCommand } from "@t3tools/shared/editor";
import { splitFilePathPosition } from "@t3tools/shared/fileLinks";
import { isPosixAbsolutePath } from "@t3tools/shared/path";
import { resolveSpawnCommand } from "@t3tools/shared/shell";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import * as ChildProcess from "effect/process/ChildProcess";
import * as ChildProcessSpawner from "effect/process/ChildProcessSpawner";
import * as Electron from "electron";

import { ElectronShell } from "../../electron/ElectronShell.ts";
import { DesktopWslEnvironment } from "../../wsl/DesktopWslEnvironment.ts";
import { wslTargetConfig, resolveWslPath } from "../../wsl/DesktopWslPaths.ts";
import { isValidDistroName, wslLinuxPathToUncPath } from "../../wsl/wslPathParsing.ts";
import { makeIpcMethod } from "../DesktopIpc.ts";
import { OPEN_WSL_EDITOR_CHANNEL } from "../channels.ts";

export function wslCodeArgs(
  distro: string,
  path: string,
  position: LaunchEditorInput["position"],
  directory: boolean,
) {
  const remote = ["--remote", `wsl+${distro}`];
  // VS Code otherwise guesses from the extension, misclassifying dotted folders and extensionless files.
  if (directory) return [...remote, "--new-window", path.endsWith("/") ? path : `${path}/`];
  if (path.includes(":")) {
    // --goto parses numeric colon segments even when they are part of the Linux filename.
    const encoded = path.split("/").map(encodeURIComponent).join("/");
    return ["--file-uri", `vscode-remote://wsl+${encodeURIComponent(distro)}${encoded}`];
  }
  const suffix = position?.line
    ? `:${position.line}${position.column ? `:${position.column}` : ""}`
    : "";
  return [...remote, "--goto", path + suffix];
}

export const openWslEditor = makeIpcMethod({
  channel: OPEN_WSL_EDITOR_CHANNEL,
  payload: DesktopWslEditorInput,
  result: Schema.Boolean,
  handler: Effect.fn("desktop.ipc.wsl.openEditor")(function* ({ environmentId, target, input }) {
    const { backendId, runningDistro } = target;
    if (
      (yield* HostProcess.Platform) !== "win32" ||
      !isValidDistroName(runningDistro) ||
      !(yield* wslTargetConfig(target, environmentId))
    )
      return false;

    const { editor, cwd, position } = input;
    const parsed = position === undefined ? splitFilePathPosition(cwd) : { path: cwd, ...position };
    let path = parsed.path;
    if (path === "~" || path.startsWith("~/")) {
      const home = yield* (yield* DesktopWslEnvironment).getUserHome(runningDistro);
      if (Option.isNone(home)) return false;
      path = home.value + path.slice(1);
    }
    if (!isPosixAbsolutePath(path) || /[\\\p{Cc}"]/u.test(path)) return false;

    const fs = yield* FileSystem.FileSystem;
    if (editor === "file-manager") {
      const mapped = yield* resolveWslPath(backendId, runningDistro, path);
      if (!mapped) return false;
      const info = yield* fs.stat(mapped).pipe(Effect.orElseSucceed(() => null));
      if (!info) return false;
      // shell.openPath would launch a file's registered application.
      if (input.reveal || info.type !== "Directory") {
        yield* (yield* ElectronShell).showItemInFolder(mapped);
        return true;
      }
      return (yield* Effect.promise(() => Electron.shell.openPath(mapped))) === "";
    }

    if (editor !== "vscode" && editor !== "vscode-insiders") return false;
    const definition = EDITORS.find((candidate) => candidate.id === editor);
    if (!definition) return false;
    const env = yield* HostProcess.Environment;
    const resolved = yield* resolveEditorCommand(definition, env);
    if (Option.isNone(resolved)) return false;
    const unc = wslLinuxPathToUncPath(runningDistro, path);
    const directory =
      unc !== null &&
      (yield* fs.stat(unc).pipe(
        Effect.map((info) => info.type === "Directory"),
        Effect.orElseSucceed(() => false),
      ));
    const args = wslCodeArgs(runningDistro, path, parsed, directory);
    const launch = yield* resolveSpawnCommand(resolved.value.command, args, { env });
    const spawner = yield* ChildProcessSpawner.ChildProcessSpawner;
    return yield* spawner
      .spawn(
        ChildProcess.make(launch.command, launch.args, {
          shell: launch.shell,
          detached: true,
          stdin: "ignore",
          stdout: "ignore",
          stderr: "ignore",
        }),
      )
      .pipe(
        Effect.flatMap((handle) => handle.unref),
        Effect.as(true),
        Effect.scoped,
        Effect.orElseSucceed(() => false),
      );
  }),
});
