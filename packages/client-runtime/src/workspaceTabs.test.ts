import { expect, it } from "vite-plus/test";
import {
  activeWorkspaceTab,
  visibleWorkspaceTabs,
  createWorkspaceTabs,
  workspaceTabCommandAction,
  workspaceTabCommands,
  workspaceTabsReducer,
  type WorkspaceTabAction,
} from "./workspaceTabs.ts";

function workspace() {
  let state = createWorkspaceTabs<string>();
  const send = (action: WorkspaceTabAction<string>) =>
    (state = workspaceTabsReducer(state, action));
  const command = (name: string) => {
    const action = workspaceTabCommandAction(state, name);
    if (!action) throw new Error("Unavailable command: " + name);
    return send(action);
  };
  return { send, command };
}

it("moves an existing view without duplicating it and restores the original pane on reopen", () => {
  const { send, command } = workspace();
  send({ type: "open", id: "tree", target: "Files", pane: "sidebar" });
  send({ type: "open", id: "a", target: "a.ts", pane: "main" });
  send({ type: "open", id: "b", target: "b.ts", pane: "main" });
  const moved = command("moveTabBottom");
  expect(moved.active).toEqual({ main: "a", bottom: "b", sidebar: "tree" });
  expect(activeWorkspaceTab(moved)?.target).toBe("b.ts");
  const closed = command("closeTab");
  expect(closed.active).toEqual({ main: "a", bottom: null, sidebar: "tree" });
  expect(workspaceTabCommands(closed)).toContain("reopenTab");
  expect(command("reopenTab").active).toEqual(moved.active);
  const reopened = send({ type: "open", id: "b", target: "b.ts", pane: "sidebar" });
  expect(reopened.tabs.map((tab) => tab.id)).toEqual(["tree", "a", "b"]);
  expect(reopened.active).toEqual({ main: "a", bottom: null, sidebar: "b" });
  expect(activeWorkspaceTab(visibleWorkspaceTabs(reopened, false))?.id).toBe("a");
  expect(activeWorkspaceTab(visibleWorkspaceTabs(reopened, true))?.id).toBe("b");
  expect(command("nextTab").active.main).toBeNull();
  expect(command("previousTab").focused).toBe("sidebar");
});

it("moves descendant paths and clears deleted files from all panes and closed history", () => {
  const { send, command } = workspace();
  const change = (path: string, newPath: string | null) =>
    send({
      type: "entryChange",
      path,
      newPath,
      filePath: (target) => target,
      rename: (_, target) => ({ id: target, target }),
    });
  send({ type: "open", id: "src2/a", target: "src2/a", pane: "main" });
  send({ type: "open", id: "src/a", target: "src/a", pane: "sidebar" });
  send({ type: "open", id: "src/b", target: "src/b", pane: "bottom" });
  command("closeTab");
  expect(change("src", "lib").active.sidebar).toBe("lib/a");
  expect(command("reopenTab").active.bottom).toBe("lib/b");
  command("closeTab");
  const next = change("lib", null);
  expect(next.tabs.map((tab) => tab.id)).toEqual(["src2/a"]);
  expect(next.active).toEqual({ main: "src2/a", bottom: null, sidebar: null });
  expect(workspaceTabCommands(next)).not.toContain("reopenTab");
});
