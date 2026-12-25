import { fetchRemoteEnvironmentDescriptor } from "@t3tools/client-runtime/environment";
import type { DesktopWslTarget } from "@t3tools/contracts/ipc";
import { isWindowsDrivePath } from "@t3tools/shared/path";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";

import { BackendInstanceId, DesktopBackendPool } from "../backend/DesktopBackendPool.ts";
import { DesktopWslEnvironment } from "./DesktopWslEnvironment.ts";
import { extractDistroFromUncPath, wslLinuxPathToUncPath } from "./wslPathParsing.ts";

const backendConfig = Effect.fnUntraced(function* (backendId: string) {
  const pool = yield* DesktopBackendPool;
  const instance = yield* pool.get(BackendInstanceId(backendId));
  if (Option.isNone(instance) || !(yield* instance.value.snapshot).ready) return null;
  const config = yield* instance.value.currentConfig;
  if (Option.isNone(config) || Option.isSome(config.value.preflightFailure)) return null;
  return config.value;
});

export const runningWslDistro = Effect.fn("desktop.wsl.runningDistro")(function* (
  backendId: string,
) {
  return (yield* backendConfig(backendId))?.runningDistro ?? null;
});

export const wslTargetConfig = Effect.fn("desktop.wsl.targetConfig")(function* (
  target: DesktopWslTarget,
  environmentId: string,
) {
  const config = yield* backendConfig(target.backendId);
  if (!config || config.runningDistro !== target.runningDistro) return null;
  // The Windows environment-id file belongs to a different server.
  const owner = yield* fetchRemoteEnvironmentDescriptor({
    httpBaseUrl: config.httpBaseUrl.href,
    timeoutMs: 1000,
  }).pipe(Effect.orElseSucceed(() => null));
  return owner?.environmentId === environmentId ? config : null;
});

export const resolveWslPath = Effect.fn("desktop.wsl.resolvePath")(function* (
  backendId: string,
  runningDistro: string,
  linuxPath: string,
) {
  const distro = yield* runningWslDistro(backendId);
  if (distro === null || distro !== runningDistro) return null;
  const unc = wslLinuxPathToUncPath(distro, linuxPath);
  if (unc === null) return null;

  // Only wslpath knows which Linux paths are Windows drives, including custom automount roots.
  const wsl = yield* DesktopWslEnvironment;
  const converted = yield* wsl.wslToWindowsPath(distro, linuxPath);
  if (Option.isNone(converted)) return unc;
  const path = converted.value;
  if (isWindowsDrivePath(path) && path.length > 2) return path;
  return extractDistroFromUncPath(path)?.toLowerCase() === distro.toLowerCase() ? unc : null;
});
