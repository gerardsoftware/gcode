import * as Atom from "effect/reactivity/Atom";
import { msg } from "gt-i18n";
import { changedProjectEntryPath } from "./projectEntryPath.ts";

export type WorkspacePane = "main" | "bottom" | "sidebar";

export interface WorkspaceTab<T> {
  readonly id: string;
  readonly target: T;
  readonly pane: WorkspacePane;
}

export interface WorkspaceTabs<T> {
  readonly tabs: readonly WorkspaceTab<T>[];
  readonly active: Readonly<Record<WorkspacePane, string | null>>;
  readonly focused: WorkspacePane;
  readonly closed: readonly WorkspaceTab<T>[];
}

interface EntryChange<T> {
  readonly type: "entryChange";
  readonly path: string;
  readonly newPath: string | null;
  readonly filePath: (target: T) => string | undefined;
  readonly rename: (target: T, path: string) => Pick<WorkspaceTab<T>, "id" | "target">;
}

export type WorkspaceTabAction<T> =
  | {
      readonly type: "open";
      readonly id: string;
      readonly target: T;
      readonly pane?: WorkspacePane;
    }
  | { readonly type: "move"; readonly id: string; readonly pane: WorkspacePane }
  | { readonly type: "select" | "close"; readonly id: string }
  | { readonly type: "focus"; readonly pane: WorkspacePane }
  | { readonly type: "reset" | "chat" | "reopen" }
  | EntryChange<T>;

export function createWorkspaceTabs<T>(): WorkspaceTabs<T> {
  return {
    tabs: [],
    active: { main: null, bottom: null, sidebar: null },
    focused: "main",
    closed: [],
  };
}

export function createThreadTabFamily<T>() {
  return Atom.family((scope: string) =>
    Atom.make(createWorkspaceTabs<T>()).pipe(
      Atom.setIdleTTL(60 * 60_000),
      Atom.withLabel(`thread-tabs:${scope}`),
    ),
  );
}

export function visibleWorkspaceTabs<T>(state: WorkspaceTabs<T>, sideVisible: boolean) {
  return state.focused === "sidebar" && !sideVisible
    ? workspaceTabsReducer(state, { type: "focus", pane: "main" })
    : state;
}

export function activeWorkspaceTab<T>(state: WorkspaceTabs<T>, pane = state.focused) {
  const id = state.active[pane];
  return state.tabs.find((tab) => tab.id === id);
}

function select<T>(state: WorkspaceTabs<T>, tab: WorkspaceTab<T>): WorkspaceTabs<T> {
  if (state.focused === tab.pane && state.active[tab.pane] === tab.id) return state;
  return { ...state, focused: tab.pane, active: { ...state.active, [tab.pane]: tab.id } };
}

function remove<T>(state: WorkspaceTabs<T>, tab: WorkspaceTab<T>): WorkspaceTabs<T> {
  const tabs = state.tabs.filter((item) => item !== tab);
  if (state.active[tab.pane] !== tab.id) return { ...state, tabs };
  const index = state.tabs.indexOf(tab);
  const samePane = (other: WorkspaceTab<T>) => other.pane === tab.pane;
  const next = tabs.slice(index).find(samePane) ?? tabs.slice(0, index).findLast(samePane);
  return {
    ...state,
    tabs,
    active: { ...state.active, [tab.pane]: next?.id ?? null },
    focused: !next && state.focused === tab.pane ? "main" : state.focused,
  };
}

function updatePaths<T>(state: WorkspaceTabs<T>, change: EntryChange<T>): WorkspaceTabs<T> {
  const renamed = new Map<string, string>();
  function update(tab: WorkspaceTab<T>): WorkspaceTab<T>[] {
    const path = change.filePath(tab.target);
    if (path === undefined) return [tab];
    const newPath = changedProjectEntryPath(path, change);
    if (newPath === path) return [tab];
    if (newPath === null) return [];
    const next = change.rename(tab.target, newPath);
    renamed.set(tab.id, next.id);
    return [{ ...tab, ...next }];
  }
  // A previously missing path may already have a tab. Prefer the moved file in its original pane.
  const updated = state.tabs.flatMap(update);
  const replaced = new Set(renamed.values());
  const tabs = updated.filter((tab) => !replaced.has(tab.id) || !state.tabs.includes(tab));
  const seen = new Set(tabs.map((tab) => tab.id));
  const closed = state.closed.flatMap(update).filter((tab) => {
    if (seen.has(tab.id)) return false;
    seen.add(tab.id);
    return true;
  });
  const selection = (pane: WorkspacePane) => {
    const id = state.active[pane];
    if (id === null) return null;
    const next = renamed.get(id) ?? id;
    return tabs.some((tab) => tab.pane === pane && tab.id === next)
      ? next
      : (tabs.find((tab) => tab.pane === pane)?.id ?? null);
  };
  const active = {
    main: selection("main"),
    bottom: selection("bottom"),
    sidebar: selection("sidebar"),
  };
  return { tabs, active, closed, focused: active[state.focused] === null ? "main" : state.focused };
}

export function workspaceTabsReducer<T>(
  state: WorkspaceTabs<T>,
  action: WorkspaceTabAction<T>,
): WorkspaceTabs<T> {
  switch (action.type) {
    case "reset":
      return createWorkspaceTabs();
    case "chat":
      return { ...state, focused: "main", active: { ...state.active, main: null } };
    case "focus":
      if (action.pane === state.focused) return state;
      return action.pane === "main" || state.active[action.pane] !== null
        ? { ...state, focused: action.pane }
        : state;
    case "entryChange":
      return updatePaths(state, action);
    case "reopen": {
      const tab = state.closed[0];
      return tab ? workspaceTabsReducer(state, { type: "open", ...tab }) : state;
    }
    case "open": {
      const existing = state.tabs.find((tab) => tab.id === action.id);
      const pane = action.pane ?? existing?.pane ?? state.focused;
      const tab = { id: action.id, target: action.target, pane };
      if (existing?.pane === pane) {
        return select(
          { ...state, tabs: state.tabs.map((item) => (item === existing ? tab : item)) },
          tab,
        );
      }
      const rest = existing ? remove(state, existing) : state;
      return select(
        {
          ...rest,
          tabs: [...rest.tabs, tab],
          closed: rest.closed.filter((item) => item.id !== tab.id),
        },
        tab,
      );
    }
    case "select":
    case "move":
    case "close": {
      const tab = state.tabs.find((item) => item.id === action.id);
      if (!tab) return state;
      if (action.type === "select") return select(state, tab);
      if (action.type === "move") {
        return workspaceTabsReducer(state, { type: "open", ...tab, pane: action.pane });
      }
      return { ...remove(state, tab), closed: [tab, ...state.closed].slice(0, 20) };
    }
  }
}

const destinations = {
  moveTabMain: "main",
  moveTabBottom: "bottom",
  moveTabSide: "sidebar",
} as const;

export const workspaceTabActions = [
  { command: "nextTab", label: msg("Next tab") },
  { command: "previousTab", label: msg("Previous tab") },
  { command: "closeTab", label: msg("Close tab") },
  { command: "reopenTab", label: msg("Reopen closed tab") },
  { command: "moveTabMain", label: msg("Move to main panel") },
  { command: "moveTabBottom", label: msg("Move to bottom panel") },
  { command: "moveTabSide", label: msg("Move to side panel") },
] as const;
export type WorkspaceTabCommand = (typeof workspaceTabActions)[number]["command"];

export function workspaceTabCommands<T>(state: WorkspaceTabs<T>): readonly WorkspaceTabCommand[] {
  return workspaceTabActions.flatMap(({ command }) =>
    workspaceTabCommandAction(state, command) ? [command] : [],
  );
}

export function workspaceTabCommandAction<T>(
  state: WorkspaceTabs<T>,
  command: string,
): WorkspaceTabAction<T> | undefined {
  const id = state.active[state.focused];
  switch (command) {
    case "closeTab":
      return id === null ? undefined : { type: "close", id };
    case "reopenTab":
      return state.closed.length > 0 ? { type: "reopen" } : undefined;
    case "moveTabMain":
    case "moveTabBottom":
    case "moveTabSide": {
      const pane = destinations[command];
      return id === null || pane === state.focused ? undefined : { type: "move", id, pane };
    }
    case "nextTab":
    case "previousTab": {
      const count = state.tabs.length;
      if (count === 0) return undefined;
      const index = state.tabs.findIndex((tab) => tab.id === id);
      const offset = command === "nextTab" ? 1 : -1;
      const next = state.tabs[index < 0 && offset < 0 ? count - 1 : index + offset];
      return next ? { type: "select", id: next.id } : { type: "chat" };
    }
    default:
      return undefined;
  }
}
