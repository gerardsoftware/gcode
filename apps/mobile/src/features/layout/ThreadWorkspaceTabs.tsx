import {
  activeWorkspaceTab,
  workspaceTabsReducer,
  type WorkspaceTabs,
  type WorkspaceTabAction,
  type WorkspacePane,
} from "@t3tools/client-runtime/workspace-tabs";
import { useGT } from "gt-react-native";
import { use, type ReactNode } from "react";
import { Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AppText } from "../../components/ui/AppText";
import { SymbolView } from "../../components/ui/AppSymbol";
import { Menu } from "../../components/ui/Menu";
import { NativeScrollView } from "../../native/NativeScrollViewMarker";
import { useBarOverlap } from "../../components/ui/useBarInset";
import { useWorkspacePaneState } from "./adaptive-workspace-context";
import { InspectorSheetContext } from "./workspace-inspector-sheet";
import { InspectorPanes } from "./inspector-host";
import type { InspectorPane } from "./inspector-panes";
import { cn } from "../../lib/cn";

export function ThreadWorkspaceTabs<T>(props: {
  readonly state: WorkspaceTabs<T>;
  readonly dispatch: (action: WorkspaceTabAction<T>) => void;
  readonly label: (target: T) => string;
  readonly open: (kind: "files" | "terminal" | "git" | "agents" | "review") => void;
  readonly files: boolean;
  readonly terminal: boolean;
}) {
  const gt = useGT();
  const { state } = props;
  const dismiss = use(InspectorSheetContext);
  const dispatch = (action: WorkspaceTabAction<T>) => {
    if (dismiss && workspaceTabsReducer(state, action).focused !== "sidebar") {
      dismiss(() => props.dispatch(action));
    } else props.dispatch(action);
  };
  const active = activeWorkspaceTab(state);
  const insets = useSafeAreaInsets();
  const locations = { main: gt`Main panel`, bottom: gt`Bottom panel`, sidebar: gt`Side panel` };
  const moves = {
    main: gt`Move to main panel`,
    bottom: gt`Move to bottom panel`,
    sidebar: gt`Move to side panel`,
  };
  const panes: WorkspacePane[] = ["main", "bottom", "sidebar"];
  const actions = [
    ...(props.files ? [{ id: "files", title: gt`Files` }] : []),
    ...(props.terminal ? [{ id: "terminal", title: gt`Terminal` }] : []),
    { id: "git", title: gt`Git` },
    { id: "review", title: gt`Review changes` },
    { id: "agents", title: gt`Agents` },
    ...panes
      .filter((pane) => active && active.pane !== pane)
      .map((pane) => ({ id: pane, title: moves[pane] })),
    ...(active ? [{ id: "close", title: gt`Close tab` }] : []),
    ...(state.closed.length ? [{ id: "reopen", title: gt`Reopen closed tab` }] : []),
  ];
  return (
    <View
      className="flex-row items-center border-t border-border bg-screen"
      style={{ paddingBottom: insets.bottom }}
    >
      <NativeScrollView horizontal showsHorizontalScrollIndicator={false} className="flex-1">
        {[null, ...state.tabs].map((tab) => {
          const selected = tab ? active?.id === tab.id : !active;
          const title = tab ? props.label(tab.target) : gt`Chat`;
          return (
            <Pressable
              key={tab?.id ?? "chat"}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              accessibilityLabel={tab ? `${title}, ${locations[tab.pane]}` : title}
              className={cn(
                "min-h-12 max-w-48 flex-row items-center gap-1 rounded-lg px-3",
                selected && "bg-input",
              )}
              onPress={() => dispatch(tab ? { type: "select", id: tab.id } : { type: "chat" })}
            >
              {tab && tab.pane !== "main" ? (
                <SymbolView
                  name={tab.pane === "bottom" ? "arrow.down" : "sidebar.right"}
                  size={14}
                  tintColorClassName="accent-icon-muted"
                  type="monochrome"
                />
              ) : null}
              <AppText
                numberOfLines={1}
                className={cn(
                  "shrink text-sm",
                  selected ? "font-t3-medium" : "text-foreground-secondary",
                )}
              >
                {title}
              </AppText>
            </Pressable>
          );
        })}
      </NativeScrollView>
      <Menu
        accessible
        accessibilityRole="button"
        accessibilityLabel={gt`Tabs`}
        actions={actions}
        onPressAction={({ nativeEvent: { event } }) => {
          if (
            event === "files" ||
            event === "terminal" ||
            event === "git" ||
            event === "agents" ||
            event === "review"
          ) {
            if (dismiss) dismiss(() => props.open(event));
            else props.open(event);
          }
          if (event === "reopen") dispatch({ type: "reopen" });
          if (event === "close" && active) dispatch({ type: "close", id: active.id });
          if (active && (event === "main" || event === "sidebar" || event === "bottom"))
            dispatch({ type: "move", id: active.id, pane: event });
        }}
      >
        <View className="size-12 items-center justify-center">
          <SymbolView
            name="ellipsis"
            size={20}
            tintColorClassName="accent-icon-muted"
            type="monochrome"
          />
        </View>
      </Menu>
    </View>
  );
}

export function ThreadWorkspaceSidebar(props: {
  readonly children: ReactNode;
  readonly tabs: ReactNode;
  readonly onFocus: () => void;
}) {
  const { panes } = useWorkspacePaneState();
  const sheet = use(InspectorSheetContext);
  if (!sheet && !panes.auxiliaryPaneVisible) return null;
  return (
    <>
      <View className="flex-1" onTouchStart={props.onFocus}>
        {props.children}
      </View>
      {sheet && props.tabs}
    </>
  );
}

export function ThreadWorkspacePane(props: {
  readonly pane: InspectorPane;
  readonly main: boolean;
  readonly onFocus: () => void;
  readonly close: () => void;
}) {
  const overlap = useBarOverlap();
  return (
    <View
      className="flex-1 overflow-hidden border-t border-border"
      style={props.main ? { paddingTop: overlap } : undefined}
      onTouchStart={props.onFocus}
    >
      <InspectorPanes
        content={{ active: props.pane.key, panes: [props.pane] }}
        onClose={props.close}
      />
    </View>
  );
}
