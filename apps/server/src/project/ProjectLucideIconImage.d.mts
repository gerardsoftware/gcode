import type { ProjectLucideIcon } from "@t3tools/contracts";

// Keep React's ambient DOM types outside the server's Node-only type environment.
export function hasProjectLucideIcon(name: string): boolean;
export function renderProjectLucideIconPng(icon: ProjectLucideIcon): Buffer | null;
