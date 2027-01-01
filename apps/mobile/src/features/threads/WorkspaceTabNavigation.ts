import { createContext } from "react";
import type { ThreadInspectorTarget } from "./thread-inspector-navigation";

export interface TabLinks {
  readonly openReview: (turnCount?: number, path?: string) => void;
  readonly openFile: (path: string, line?: number) => void;
  readonly openPreview: (target: ThreadInspectorTarget) => void;
}
export const ThreadTabLinks = createContext<TabLinks | null>(null);

export const WorkspaceTabNavigation = createContext<{
  readonly openFile: (path: string) => void;
  readonly openTerminal: (id: string) => void;
  readonly close: () => void;
  readonly chat: () => void;
} | null>(null);
