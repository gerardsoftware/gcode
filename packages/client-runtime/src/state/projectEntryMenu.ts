import type { EnvironmentId } from "@t3tools/contracts/baseSchemas";
import type { ProjectEntry } from "@t3tools/contracts/project";
import type { ServerConfig } from "@t3tools/contracts/server";
import type * as AtomRegistry from "effect/reactivity/AtomRegistry";
import { msg, type M } from "gt-i18n";
import type { createProjectEnvironmentAtoms } from "./projectCommands.ts";
import { atomCommandFailureMessage, runAtomCommand } from "./runtime.ts";

export interface ProjectEntryChange {
  readonly path: string;
  readonly newPath: string | null;
}

type EntryCommand = "createFile" | "createDirectory" | "renameEntry" | "deleteEntry";
type Item = {
  id: EntryCommand;
  title: string;
  icon: string;
  destructive: boolean;
  onPress: () => void;
};

export function projectEntryMenu(options: {
  readonly isActive?: () => boolean;
  readonly environmentId: EnvironmentId;
  readonly cwd: string | null;
  readonly registry: AtomRegistry.AtomRegistry;
  readonly commands: Pick<ReturnType<typeof createProjectEnvironmentAtoms>, EntryCommand>;
  readonly config: ServerConfig | null | undefined;
  readonly permissions: Record<EntryCommand, boolean>;
  readonly messages: M;
  readonly prompt: (input: {
    title: string;
    message: string;
    initialValue: string;
    confirmText: string;
  }) => Promise<string | undefined>;
  readonly confirm: (input: {
    title: string;
    message: string;
    confirmText: string;
    destructive: boolean;
  }) => Promise<boolean>;
  readonly alert: (title: string, message: string) => void;
  readonly refresh: (reveal: string | null) => void;
  readonly onCreateFile: (path: string) => void;
  readonly onEntryChange?: ((change: ProjectEntryChange) => void) | undefined;
}) {
  const { messages: m, cwd, environmentId, commands, config, permissions, registry } = options;
  return (entry?: ProjectEntry): Item[] => {
    const items: Item[] = [];
    if (cwd === null || (entry && entry.path.trim() !== entry.path)) return items;
    const add = (id: EntryCommand, title: string, icon: string) => {
      if (!permissions[id]) return;
      const perform = async () => {
        const source = entry?.path ?? "";
        const relativePath =
          id === "deleteEntry"
            ? source
            : (
                await options.prompt({
                  title,
                  message: m(
                    msg("Enter a workspace-relative path. Missing folders will be created."),
                  ),
                  initialValue: id === "renameEntry" || !source ? source : source + "/",
                  confirmText: id === "renameEntry" ? m(msg("Rename")) : m(msg("Create")),
                })
              )?.trim();
        if (!relativePath || (id === "renameEntry" && relativePath === source)) return;
        if (
          id === "deleteEntry" &&
          !(await options.confirm({
            title,
            message:
              entry?.kind === "directory"
                ? m(
                    msg`Permanently delete “${{ relativePath }}” and all its contents? This cannot be undone.`,
                  )
                : m(msg`Permanently delete “${{ relativePath }}”? This cannot be undone.`),
            confirmText: m(msg("Delete")),
            destructive: true,
          }))
        )
          return;
        if (options.isActive?.() === false) return;
        const target = { environmentId, input: { cwd, relativePath } };
        const report = { reportFailure: false };
        const result =
          id === "renameEntry"
            ? await runAtomCommand(
                registry,
                commands.renameEntry,
                {
                  environmentId,
                  input: { cwd, relativePath: source, newRelativePath: relativePath },
                },
                report,
              )
            : id === "deleteEntry"
              ? await runAtomCommand(registry, commands.deleteEntry, target, report)
              : await runAtomCommand(registry, commands[id], target, report);
        if (options.isActive?.() === false) return;
        if (result._tag === "Failure") {
          options.alert(title, atomCommandFailureMessage(result, m));
          return;
        }
        const path = id === "deleteEntry" ? null : result.value.relativePath;
        options.refresh(path);
        if (id === "createFile") options.onCreateFile(result.value.relativePath);
        if (id === "renameEntry" || id === "deleteEntry") {
          options.onEntryChange?.({ path: source, newPath: path });
        }
      };
      items.push({ id, title, icon, destructive: id === "deleteEntry", onPress: perform });
    };
    if (!entry || entry.kind === "directory") {
      if (config?.workspaceFileCreation) add("createFile", m(msg("New file")), "doc.badge.plus");
      if (config?.workspaceDirectoryCreation)
        add("createDirectory", m(msg("New folder")), "folder.badge.plus");
    }
    if (entry && config?.workspaceEntryMutations) {
      add("renameEntry", m(msg("Rename or move")), "pencil");
      add("deleteEntry", m(msg("Delete")), "trash");
    }
    return items;
  };
}
