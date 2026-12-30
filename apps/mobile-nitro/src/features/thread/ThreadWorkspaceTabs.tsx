import { useAtomValue } from "@effect/atom-react";
import { appAtomRegistry } from "../../state/registry.ts";
import { projectEntryPath, projectPanelPath } from "@t3tools/client-runtime/project-entry-path";
import {
  activeWorkspaceTab,
  createThreadTabFamily,
  visibleWorkspaceTabs,
  workspaceTabActions,
  workspaceTabCommands,
  workspaceTabCommandAction,
  workspaceTabsReducer,
  type WorkspacePane,
  type WorkspaceTabAction,
} from "@t3tools/client-runtime/workspace-tabs";
import { msg } from "gt-i18n";
import { useCallback, useState } from "react";
import { View } from "nitro-ui-renderer";
import { useMessages } from "../../i18n/messages.ts";
import { SingleScreenStack } from "../../navigation/createSheetSplitNavigator.tsx";
import {
  type InspectorPaneSpec,
  InspectorPaneContext,
  SplitRoleContext,
  useOptionalSplitView,
} from "../../navigation/splitView.ts";
import { ButtonChip, ChipRow, FilterMenuChip } from "../../ui/MenuChips.tsx";
import { useSafeArea } from "../../ui/safeArea.ts";
import { useTheme } from "../../ui/theme.ts";
import { useHardwareKeyboardCommand } from "../keyboard/hardwareKeyboardCommands.ts";
import type { ThreadInspectorPreviewTarget } from "./threadInspectorContext.ts";

type ThreadInspectorMode =
  | "files"
  | "git"
  | "review"
  | "terminal"
  | "agents"
  | "browser"
  | "device";
type PreviewTarget = Exclude<ThreadInspectorPreviewTarget, { type: "file" }>;
type Target =
  | { readonly kind: ThreadInspectorMode }
  | { readonly kind: "file"; readonly path: string; readonly line?: number }
  | { readonly kind: "preview"; readonly preview: PreviewTarget };

function fileTab(path: string, line?: number) {
  return {
    id: `file:${path}`,
    target: { kind: "file" as const, path, ...(line === undefined ? {} : { line }) },
  };
}

const threadTabs = createThreadTabFamily<Target>();

export function useThreadWorkspaceTabs(enabled: boolean, wide: boolean, scope: string) {
  const split = useOptionalSplitView();
  const tabAtom = threadTabs(enabled ? scope : "");
  const state = useAtomValue(tabAtom);
  const [revision, setRevision] = useState(0);
  const dispatch = useCallback(
    (action: WorkspaceTabAction<Target>) => {
      if (!enabled) return;
      const prev = appAtomRegistry.get(tabAtom);
      const next = workspaceTabsReducer(prev, action);
      if (prev === next) {
        if (next.focused === "sidebar" && action.type !== "entryChange") split?.showInspector();
        return;
      }
      appAtomRegistry.set(tabAtom, next);
      setRevision((value) => value + 1);
      if (next.active.sidebar === null || (!wide && next.focused !== "sidebar")) {
        split?.hideInspector();
      } else if (next.focused === "sidebar" && action.type !== "entryChange") {
        split?.showInspector();
      }
    },
    [enabled, split, wide, tabAtom],
  );

  const open = useCallback(
    (mode: ThreadInspectorMode, pane?: WorkspacePane) => {
      const existing = appAtomRegistry.get(tabAtom).tabs.find((tab) => tab.id === mode);
      dispatch({
        type: "open",
        id: mode,
        target: { kind: mode },
        pane: pane ?? existing?.pane ?? (wide ? "sidebar" : "main"),
      });
    },
    [dispatch, wide, tabAtom],
  );
  const toggle = useCallback(
    (mode: ThreadInspectorMode) => {
      if (appAtomRegistry.get(tabAtom).active.sidebar === mode && split?.isInspectorVisible) {
        split.hideInspector();
      } else if (appAtomRegistry.get(tabAtom).active.main === mode) {
        dispatch({ type: "chat" });
      } else open(mode);
    },
    [dispatch, open, split, tabAtom],
  );
  const openFile = useCallback(
    (path: string, line?: number, source?: WorkspacePane) => {
      const pane =
        source ?? appAtomRegistry.get(tabAtom).tabs.find((tab) => tab.id === "files")?.pane;
      dispatch({
        type: "open",
        ...fileTab(path, line),
        pane: pane === "bottom" ? "bottom" : "main",
      });
    },
    [dispatch, tabAtom],
  );
  const onEntryChange = useCallback(
    ({ path, newPath }: { path: string; newPath: string | null }) => {
      dispatch({
        type: "entryChange",
        path,
        newPath,
        filePath: (target) => (target.kind === "file" ? projectEntryPath(target.path) : undefined),
        rename: (_, next) => fileTab(projectPanelPath(next)),
      });
    },
    [dispatch],
  );
  const openPreview = useCallback(
    (preview: PreviewTarget) => {
      const id =
        preview.type === "localPreview"
          ? `url:${preview.environmentId}:${preview.url}`
          : `thread:${preview.environmentId}:${preview.threadId}`;
      dispatch({
        type: "open",
        id,
        target: { kind: "preview", preview },
        pane: wide ? "sidebar" : "main",
      });
    },
    [dispatch, wide],
  );
  // Dismissing a native sheet leaves its tabs available, but shortcuts should address a visible tab.
  const keyboardState = visibleWorkspaceTabs(state, Boolean(split?.isInspectorVisible));
  const commands = enabled ? workspaceTabCommands(keyboardState) : [];
  useHardwareKeyboardCommand(commands, (command) => {
    const action = workspaceTabCommandAction(keyboardState, command);
    if (!action) return false;
    dispatch(action);
    return true;
  });
  return { state, dispatch, open, toggle, openFile, onEntryChange, openPreview, revision };
}

type Workspace = ReturnType<typeof useThreadWorkspaceTabs>;

interface PaneProps {
  readonly workspace: Workspace;
  readonly pane: WorkspacePane;
  readonly specs: readonly InspectorPaneSpec[];
}

export function ThreadTabBar({ workspace, pane, specs }: PaneProps) {
  const { state, dispatch } = workspace;
  const m = useMessages();
  const theme = useTheme();
  const safe = useSafeArea("top", "left", "right");
  const active = activeWorkspaceTab(state, pane);
  const tabs = state.tabs.filter((tab) => tab.pane === pane);
  const other = state.tabs.filter((tab) => tab.pane !== pane);
  const title = (id: string) => specs.find((s) => s.key === id)?.title ?? m(msg("Files"));
  const paneLabel = {
    main: m(msg("Main panel")),
    bottom: m(msg("Bottom panel")),
    sidebar: m(msg("Side panel")),
  };
  const panelState = workspaceTabsReducer(state, { type: "focus", pane });
  const items = [
    ...workspaceTabActions.flatMap(({ command, label }) => {
      if (
        command === "nextTab" ||
        command === "previousTab" ||
        !workspaceTabCommandAction(panelState, command)
      )
        return [];
      return [{ id: command, title: m(label), on: false, group: paneLabel[pane] }];
    }),
    ...other.map((tab) => ({
      id: tab.id,
      title: title(tab.id),
      group: paneLabel[tab.pane],
      on: false,
    })),
  ];
  return (
    <View
      layout={{
        paddingTop: pane === "bottom" ? 0 : safe.top,
        paddingLeft: safe.left,
        paddingRight: safe.right,
      }}
      style={{ background: theme.screen }}
    >
      <ChipRow inset={10}>
        {pane === "main" ? (
          <ButtonChip
            key="chat"
            chip={{
              id: "chat",
              label: m(msg("Chat")),
              active: active === undefined,
              icon: "bubble.left",
              onPress: () => dispatch({ type: "chat" }),
            }}
          />
        ) : null}
        {items.length > 0 ? (
          <FilterMenuChip
            key="tabs"
            label={m(msg("Tabs"))}
            accessibilityTitle={paneLabel[pane]}
            items={items}
            onSelect={(id) =>
              dispatch(workspaceTabCommandAction(panelState, id) ?? { type: "select", id })
            }
          />
        ) : null}
        {tabs.map((tab) => (
          <ButtonChip
            key={tab.id}
            chip={{
              id: tab.id,
              label: title(tab.id),
              active: active?.id === tab.id,
              icon:
                pane === "main"
                  ? "rectangle"
                  : pane === "sidebar"
                    ? "sidebar.right"
                    : "rectangle.split.1x2",
              onPress: () => dispatch({ type: "select", id: tab.id }),
            }}
          />
        ))}
      </ChipRow>
    </View>
  );
}

export function ThreadWorkspacePane(props: PaneProps) {
  const { workspace, pane, specs } = props;
  const active = activeWorkspaceTab(workspace.state, pane);
  const spec = specs.find((s) => s.key === active?.id);
  if (!spec || !active) return null;
  return (
    <View layout={{ flex: 1 }}>
      {pane === "bottom" ? <ThreadTabBar {...props} /> : null}
      <SingleScreenStack
        key={active.id}
        title={spec.title}
        headerShown={spec.headerShown !== false}
      >
        <SplitRoleContext.Provider value="inspector">
          <InspectorPaneContext.Provider
            value={{
              active: true,
              presentedInSheet: false,
              close: () => workspace.dispatch({ type: "close", id: active.id }),
              closeAndRun: (then) => then(),
            }}
          >
            {spec.render()}
          </InspectorPaneContext.Provider>
        </SplitRoleContext.Provider>
      </SingleScreenStack>
    </View>
  );
}
