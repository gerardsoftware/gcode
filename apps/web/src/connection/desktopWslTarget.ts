import type { EnvironmentId } from "@t3tools/contracts/baseSchemas";
import { useAtomValue } from "@effect/atom-react";
import { connectionCatalogDisplayUrl } from "@t3tools/client-runtime/connection";
import { PRIMARY_LOCAL_ENVIRONMENT_ID, type DesktopWslTarget } from "@t3tools/contracts/ipc";
import * as Atom from "effect/reactivity/Atom";

import { appAtomRegistry } from "../rpc/atomRegistry";
import { environmentCatalog } from "./catalog";
import { desktopLocalBackendId } from "./desktopLocal";
import { desktopLocalBootstrapsAtom } from "./useDesktopLocalBootstraps";

// WSL-only mode changes the primary on relaunch. Secondary backends can change in-session.
const primaryBootstrapAtom = Atom.make(() =>
  window.desktopBridge
    ?.getLocalEnvironmentBootstraps()
    .find((entry) => entry.id === PRIMARY_LOCAL_ENVIRONMENT_ID),
);

const desktopWslBootstrapAtom = Atom.family((environmentId: EnvironmentId | null) =>
  Atom.make((get) => {
    if (
      environmentId === null ||
      typeof window === "undefined" ||
      window.desktopBridge?.getClientPlatform?.() !== "win32"
    )
      return null;
    const entry = get(environmentCatalog.catalogValueAtom).entries.get(environmentId);
    if (!entry?.enabled || entry.unsupportedReason !== undefined) return null;
    const primary = entry.target._tag === "PrimaryConnectionTarget";
    const backendId = primary ? PRIMARY_LOCAL_ENVIRONMENT_ID : desktopLocalBackendId(entry.target);
    if (!backendId || (!primary && !backendId.startsWith("wsl:"))) return null;
    const bootstrap = primary
      ? get(primaryBootstrapAtom)
      : get(desktopLocalBootstrapsAtom).find((candidate) => candidate.id === backendId);
    if (
      !bootstrap?.runningDistro ||
      !bootstrap.httpBaseUrl ||
      bootstrap.httpBaseUrl !== connectionCatalogDisplayUrl(entry)
    )
      return null;
    return bootstrap;
  }),
);

export const desktopWslRequiresTunnelAtom = Atom.family((environmentId: EnvironmentId) =>
  Atom.make((get) => get(desktopWslBootstrapAtom(environmentId))?.wslRequiresTunnel === true),
);

export const desktopWslTargetAtom = Atom.family((environmentId: EnvironmentId | null) =>
  Atom.make((get): DesktopWslTarget | null => {
    const bootstrap = get(desktopWslBootstrapAtom(environmentId));
    return bootstrap?.runningDistro
      ? { backendId: bootstrap.id, runningDistro: bootstrap.runningDistro }
      : null;
  }).pipe(
    Atom.withEquality<DesktopWslTarget | null>(
      (a, b) => a?.backendId === b?.backendId && a?.runningDistro === b?.runningDistro,
    ),
    Atom.withLabel(`desktop-wsl-target:${environmentId}`),
  ),
);

export function useDesktopWslTarget(environmentId: EnvironmentId | null | undefined) {
  return useAtomValue(desktopWslTargetAtom(environmentId ?? null));
}

export function readDesktopWslTarget(environmentId: EnvironmentId | null | undefined) {
  return appAtomRegistry.get(desktopWslTargetAtom(environmentId ?? null));
}
