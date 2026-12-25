import { DesktopWslTarget } from "@t3tools/contracts/ipc";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import * as Electron from "electron";

import * as DesktopEnvironment from "../../app/DesktopEnvironment.ts";
import { wslTargetConfig, resolveWslPath } from "../../wsl/DesktopWslPaths.ts";
import * as ElectronWindow from "../../electron/ElectronWindow.ts";
import * as IpcChannels from "../channels.ts";
import { makeIpcMethod } from "../DesktopIpc.ts";
import { getHostEnvironmentId } from "./localEnvironment.ts";

export const startFileDrag = makeIpcMethod({
  channel: IpcChannels.START_FILE_DRAG_CHANNEL,
  payload: Schema.Struct({
    environmentId: Schema.String,
    path: Schema.String,
    wsl: Schema.optionalKey(DesktopWslTarget),
  }),
  result: Schema.Boolean,
  handler: Effect.fn("desktop.ipc.fileDrag.start")(function* (input, event) {
    const environment = yield* DesktopEnvironment.DesktopEnvironment;
    if (environment.platform !== "darwin" && environment.platform !== "win32") return false;
    const window = yield* (yield* ElectronWindow.ElectronWindow).main;
    if (Option.isNone(window) || event?.sender.id !== window.value.webContents.id) return false;
    let file = input.path;
    if (input.wsl) {
      if (environment.platform !== "win32") return false;
      const { backendId, runningDistro } = input.wsl;
      if (!(yield* wslTargetConfig(input.wsl, input.environmentId))) return false;
      const converted = yield* resolveWslPath(backendId, runningDistro, input.path);
      if (converted === null) return false;
      file = converted;
    } else {
      const hostEnvironmentId = yield* getHostEnvironmentId.handler(undefined);
      if (hostEnvironmentId === null || input.environmentId !== hostEnvironmentId) return false;
    }
    const fs = yield* FileSystem.FileSystem;
    if (!environment.path.isAbsolute(file) || !(yield* fs.exists(file))) return false;
    return yield* Effect.promise(async () => {
      try {
        const icon = await Electron.app.getFileIcon(file, { size: "normal" });
        window.value.webContents.startDrag({ file, icon });
        return true;
      } catch {
        return false;
      }
    });
  }),
});
