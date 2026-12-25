import type { DesktopWslPreviewInput } from "@t3tools/contracts/ipc";
import * as HostProcess from "@t3tools/shared/HostProcess";
import { NetService } from "@t3tools/shared/Net";
import { parseWindowsTcpListeners } from "@t3tools/shared/preview";
import { windowsSystem32Path } from "@t3tools/shared/windowsSystem";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as ChildProcess from "effect/process/ChildProcess";
import * as ChildProcessSpawner from "effect/process/ChildProcessSpawner";

import { wslTargetConfig } from "./DesktopWslPaths.ts";

export const canHostWslTab = Effect.fn("desktop.wsl.canHostTab")(function* (
  input: typeof DesktopWslPreviewInput.Type,
) {
  const { wsl, port } = input;
  const config = yield* wslTargetConfig(wsl, input.environmentId);
  if (!config) return false;
  // The renderer can still have the previous backend's bootstrap after a restart.
  if (config.wslRequiresTunnel) return input.route === "tunnel";
  if (input.route !== "direct") return false;
  if (port === null) return true;
  const net = yield* NetService;
  if (!(yield* net.hasListenerOnHost(port, "127.0.0.1"))) return false;

  // Mirrored ignoredPorts and NAT permit a different Windows app on the same port.
  // Mirrored Linux sockets need no Windows listener. A NAT listener belongs to WSL's relay.
  const spawner = yield* ChildProcessSpawner.ChildProcessSpawner;
  const env = yield* HostProcess.Environment;
  const output = (exe: string, args: string[]) =>
    spawner
      .string(
        ChildProcess.make(windowsSystem32Path(env, exe), args, {
          stdin: "ignore",
          stderr: "ignore",
        }),
      )
      .pipe(
        Effect.timeoutOption("2 seconds"),
        Effect.orElseSucceed(() => Option.none<string>()),
      );
  const table = yield* output("netstat.exe", ["-ano"]);
  if (Option.isNone(table)) return false;
  const owners = new Set(
    parseWindowsTcpListeners(table.value)
      .filter((entry) => entry.port === port)
      .map((entry) => entry.pid),
  );
  for (const pid of owners) {
    if (pid === null) return false;
    const row = yield* output("tasklist.exe", ["/fi", `PID eq ${pid}`, "/fo", "csv", "/nh"]);
    if (Option.isNone(row) || !/^"wsl(?:relay|host)\.exe",/i.test(row.value.trim())) return false;
  }
  return true;
});
