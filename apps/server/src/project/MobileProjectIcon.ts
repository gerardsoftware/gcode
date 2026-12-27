import type { OrchestrationProjectShell } from "@t3tools/contracts/orchestrationProject";
import type { ProjectIconOverride, ProjectLucideIcon } from "@t3tools/contracts/project";
import * as Effect from "effect/Effect";

// Stock mobile renders these via native SF/Material symbols without fetching an asset.
const NATIVE_MOBILE_SYMBOL_LUCIDE_NAMES = new Set(["message-square-dashed"]);

type LucideImageModule = typeof import("./ProjectLucideIconImage.mjs");

let lucideImageModulePromise: Promise<LucideImageModule> | undefined;

function loadLucideImageModule(): Promise<LucideImageModule> {
  lucideImageModulePromise ??= import("./ProjectLucideIconImage.mjs");
  return lucideImageModulePromise;
}

export function isMobileAppUserAgent(userAgent: string | undefined): boolean {
  if (!userAgent) return false;
  if (/\b(?:Mozilla|Electron)\//i.test(userAgent)) return false;
  return /\b(?:okhttp|CFNetwork|Darwin)\/|\bT3(?:\s+)?Code\s+Mobile\b/i.test(userAgent);
}

export function mobileLucideProjectIcon(
  projectIcon: ProjectIconOverride | null | undefined,
): ProjectLucideIcon | null {
  if (projectIcon?.kind !== "lucide") return null;
  if (NATIVE_MOBILE_SYMBOL_LUCIDE_NAMES.has(projectIcon.name)) return null;
  return projectIcon;
}

function mobileLucideFaviconPath(icon: ProjectLucideIcon): string {
  return `lucide/${icon.name}/${icon.color}.png`;
}

export const adaptProjectShellsForMobileClient = Effect.fn(
  "MobileProjectIcon.adaptProjectShellsForMobileClient",
)(function* (projects: ReadonlyArray<OrchestrationProjectShell>) {
  if (!projects.some((project) => mobileLucideProjectIcon(project.projectIcon) !== null)) {
    return projects;
  }
  const renderer = yield* Effect.tryPromise({
    try: () => loadLucideImageModule(),
    catch: () => null,
  }).pipe(Effect.orElseSucceed(() => null));
  if (renderer === null) return projects;
  return projects.map((project) => {
    const icon = mobileLucideProjectIcon(project.projectIcon);
    if (icon === null || !renderer.hasProjectLucideIcon(icon.name)) {
      return project;
    }
    return {
      ...project,
      projectIcon: null,
      faviconPath: mobileLucideFaviconPath(icon),
    };
  });
});

export const adaptProjectShellForMobileClient = Effect.fn(
  "MobileProjectIcon.adaptProjectShellForMobileClient",
)(function* (project: OrchestrationProjectShell) {
  const icon = mobileLucideProjectIcon(project.projectIcon);
  if (icon === null) return project;
  const renderer = yield* Effect.tryPromise({
    try: () => loadLucideImageModule(),
    catch: () => null,
  }).pipe(Effect.orElseSucceed(() => null));
  if (renderer === null || !renderer.hasProjectLucideIcon(icon.name)) {
    return project;
  }
  return {
    ...project,
    projectIcon: null,
    faviconPath: mobileLucideFaviconPath(icon),
  };
});
