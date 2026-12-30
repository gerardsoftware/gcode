import { ancestorDirectories } from "@t3tools/client-runtime/project-entry-path";
import { useAtomValue } from "@effect/atom-react";
import { projectEntryMenu, type ProjectEntryChange } from "@t3tools/client-runtime/state/projects";
import type { EnvironmentId } from "@t3tools/contracts/baseSchemas";
import type { ProjectEntry } from "@t3tools/contracts/project";
import { useGT, useMessages } from "gt-react-native";
import { useLayoutEffect, useRef, type ComponentProps } from "react";
import { View } from "react-native";
import { AppText as Text } from "../../components/ui/AppText";
import { SymbolView } from "../../components/ui/AppSymbol";
import * as Dialog from "../../components/ui/Dialog";
import { Menu } from "../../components/ui/Menu";
import { useStableCallback } from "../../lib/useStableCallback";
import { appAtomRegistry } from "../../state/atom-registry";
import { projectEnvironment } from "../../state/projects";
import { serverEnvironment } from "../../state/server";
import { FileTreeBrowser, FileTreeActionsContext } from "./FileTreeBrowser";

export function WorkspaceFileTree(
  props: ComponentProps<typeof FileTreeBrowser> & {
    readonly environmentId: EnvironmentId;
    readonly cwd: string | null;
    readonly onEntryChange?: ((change: ProjectEntryChange) => void) | undefined;
    readonly clearSearch: () => void;
  },
) {
  const { environmentId, cwd, onEntryChange, clearSearch, ...tree } = props;
  const gt = useGT();
  const active = useRef(false);
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- a command may finish after navigation unmounts this keyed tree
  useLayoutEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
    };
  }, []);
  const isActive = useStableCallback(() => active.current);
  const menu = projectEntryMenu({
    isActive,
    environmentId,
    cwd,
    registry: appAtomRegistry,
    commands: projectEnvironment,
    config: useAtomValue(serverEnvironment.configValueAtom(environmentId)),
    permissions: {
      createFile: useAtomValue(projectEnvironment.createFile.permissionAtom(environmentId)),
      createDirectory: useAtomValue(
        projectEnvironment.createDirectory.permissionAtom(environmentId),
      ),
      renameEntry: useAtomValue(projectEnvironment.renameEntry.permissionAtom(environmentId)),
      deleteEntry: useAtomValue(projectEnvironment.deleteEntry.permissionAtom(environmentId)),
    },
    messages: useMessages(),
    confirm: (input) =>
      new Promise((resolve) => {
        void Dialog.confirm({
          ...input,
          onConfirm: () => resolve(true),
          onCancel: () => resolve(false),
        });
      }),
    prompt: (input) =>
      new Promise((resolve) => {
        void Dialog.prompt({ ...input, onConfirm: resolve, onCancel: () => resolve(undefined) });
      }),
    alert: Dialog.alert,
    refresh: useStableCallback(async (path: string | null) => {
      clearSearch();
      await tree.onRefresh();
      if (path && isActive()) {
        tree.setExpandedPaths((current) => new Set([...current, ...ancestorDirectories(path)]));
      }
    }),
    onEntryChange,
    onCreateFile: tree.onSelectFile,
  });
  const renderActions = (entry?: ProjectEntry) => {
    const items = menu(entry);
    if (!items.length) return null;
    const label = entry ? gt`Actions for ${{ path: entry.path }}` : gt`New file or folder`;
    return (
      <Menu
        accessibilityRole="button"
        accessibilityLabel={label}
        actions={items.map((item) => ({
          id: item.id,
          title: item.title,
          image: item.icon,
          attributes: { destructive: item.destructive },
        }))}
        onPressAction={({ nativeEvent }) =>
          items.find((item) => item.id === nativeEvent.event)?.onPress()
        }
      >
        <View className="h-11 flex-row items-center justify-center gap-2 px-3">
          <SymbolView
            name={entry ? "ellipsis" : "plus"}
            size={17}
            tintColorClassName="accent-icon-muted"
            type="monochrome"
          />
          {entry ? null : (
            <Text className="font-t3-medium text-sm text-foreground-secondary">{label}</Text>
          )}
        </View>
      </Menu>
    );
  };
  return (
    <FileTreeActionsContext.Provider value={renderActions}>
      <FileTreeBrowser {...tree} />
    </FileTreeActionsContext.Provider>
  );
}
