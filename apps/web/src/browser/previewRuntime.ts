import { useAtomValue } from "@effect/atom-react";
import type { EnvironmentId } from "@t3tools/contracts/baseSchemas";
import { allowsPreviewTunnel } from "@t3tools/contracts/managedPolicy";
import type { PreviewRuntime, PreviewSessionSnapshot } from "@t3tools/contracts/preview";
import * as Atom from "effect/reactivity/Atom";

import { environmentCatalog } from "~/connection/catalog";
import { desktopWslTargetAtom, desktopWslRequiresTunnelAtom } from "~/connection/desktopWslTarget";
import { isElectron } from "~/env";
import { isPreviewSupportedInRuntime } from "~/previewStateStore";
import { appAtomRegistry } from "~/rpc/atomRegistry";
import { primaryEnvironmentIdAtom } from "~/state/primaryEnvironment";
import {
  readEnvironmentSupportsServerBrowser,
  useEnvironmentSupportsServerBrowser,
} from "~/state/entities";
import { environmentServerConfigsAtom } from "~/state/server";

import { tunnelsEnvironmentLoopback } from "./browserTargetResolver";

// Only backends started by this desktop have a private browser control channel.
export const desktopBrowserEnvironmentIdsAtom = Atom.make((get): ReadonlySet<EnvironmentId> => {
  const ids = new Set<EnvironmentId>();
  if (!isElectron) return ids;
  const primary = get(primaryEnvironmentIdAtom);
  if (primary !== null) ids.add(primary);
  if (typeof window !== "undefined" && window.desktopBridge?.getClientPlatform?.() === "win32") {
    for (const id of get(environmentCatalog.catalogValueAtom).entries.keys()) {
      if (get(desktopWslTargetAtom(id))) ids.add(id);
    }
  }
  return ids;
}).pipe(
  Atom.withEquality<ReadonlySet<EnvironmentId>>(
    (a, b) => a.size === b.size && [...a].every((id) => b.has(id)),
  ),
  Atom.withLabel("preview:desktop-browser-environments"),
);

/** Whether this desktop loads the environment's localhost itself: it is local, or its tunnel is on. */
const desktopLoadsLoopbackAtom = Atom.family((environmentId: EnvironmentId) =>
  Atom.make((get) => {
    const target = get(environmentCatalog.catalogValueAtom).entries.get(environmentId)?.target;
    if (!tunnelsEnvironmentLoopback(target) && !get(desktopWslRequiresTunnelAtom(environmentId)))
      return true;
    const config = get(environmentServerConfigsAtom).get(environmentId);
    return config !== undefined && allowsPreviewTunnel(config);
  }).pipe(Atom.withLabel(`preview:desktop-loads-loopback:${environmentId}`)),
);

export function previewRuntimeFor(environmentId: EnvironmentId): PreviewRuntime | undefined {
  if (!readEnvironmentSupportsServerBrowser(environmentId)) return undefined;
  // Without its tunnel, another environment's tabs stream from it, as on the web.
  if (
    isPreviewSupportedInRuntime() &&
    !appAtomRegistry.get(desktopBrowserEnvironmentIdsAtom).has(environmentId) &&
    appAtomRegistry.get(desktopLoadsLoopbackAtom(environmentId))
  ) {
    return undefined;
  }
  return "server";
}

export function alternatePreviewRuntime(
  environmentId: EnvironmentId,
  desktopEnvironments: ReadonlySet<EnvironmentId>,
  serverBrowser: boolean,
  desktopLoadsLoopback: boolean,
  snapshot: Pick<PreviewSessionSnapshot, "runtime"> | null | undefined,
): PreviewRuntime | null {
  if (!snapshot || !serverBrowser || !isPreviewSupportedInRuntime()) return null;
  if (desktopEnvironments.has(environmentId)) return null;
  if (snapshot.runtime === "server") return desktopLoadsLoopback ? "desktop" : null;
  return "server";
}

export function useDesktopLoadsLoopback(environmentId: EnvironmentId): boolean {
  return useAtomValue(desktopLoadsLoopbackAtom(environmentId));
}

export function isPreviewAvailableFor(environmentId: EnvironmentId): boolean {
  return isPreviewSupportedInRuntime() || readEnvironmentSupportsServerBrowser(environmentId);
}

export function usePreviewAvailable(environmentId: EnvironmentId | null): boolean {
  const serverBrowser = useEnvironmentSupportsServerBrowser(environmentId);
  return isPreviewSupportedInRuntime() || serverBrowser;
}

export function rendersServerTabNatively(
  environmentId: EnvironmentId,
  desktopEnvironments: ReadonlySet<EnvironmentId>,
  snapshot: Pick<PreviewSessionSnapshot, "runtime" | "headless"> | null | undefined,
): boolean {
  return (
    isElectron &&
    snapshot?.runtime === "server" &&
    !snapshot.headless &&
    desktopEnvironments.has(environmentId)
  );
}

export function useRendersServerTabNatively(
  environmentId: EnvironmentId,
  snapshot: Pick<PreviewSessionSnapshot, "runtime" | "headless"> | null | undefined,
): boolean {
  return rendersServerTabNatively(
    environmentId,
    useAtomValue(desktopBrowserEnvironmentIdsAtom),
    snapshot,
  );
}
