import { squashAtomCommandFailure } from "@t3tools/client-runtime/state/runtime";
import {
  findProjectByPath,
  inferProjectTitleFromPath,
} from "@t3tools/client-runtime/state/projects";
import { useAtomValue } from "@effect/atom-react";
import type { DesktopAppActivationRequest } from "@t3tools/contracts/desktopAppActivation";
import type { EnvironmentId } from "@t3tools/contracts/baseSchemas";
import { useMessages, msg } from "gt-react";
import { isWslSharePath } from "@t3tools/shared/path";

import { readDesktopWslTarget } from "../connection/desktopWslTarget";
import { readWslProjectSelection } from "../connection/desktopWslPaths";
import { appAtomRegistry } from "../rpc/atomRegistry";
import { handleDesktopAppActivationRequest } from "../desktopAppActivation";

import { newProjectId } from "../lib/utils";
import { readProjects, waitForProject } from "../state/entities";
import { readEnvironment, useEnvironmentConnectedWithConfig } from "../state/environments";
import { localEnvironmentIdAtom } from "../state/primaryEnvironment";
import { projectEnvironment } from "../state/projects";
import { environmentShell, useEnvironmentShellHasSnapshot } from "../state/shell";
import { useAtomCommand } from "../state/use-atom-command";
import { useOrchestrationCommand } from "../state/use-orchestration-command";
import { reportProjectFailure } from "./useProjectGroupUpdate";
import { useNewThreadHandler } from "./useHandleNewThread";

function readWorkspaceTarget(environmentId: EnvironmentId | undefined) {
  const target = environmentId ? readEnvironment(environmentId) : null;
  if (
    target?.connection.phase !== "connected" ||
    target.serverConfig === null ||
    !appAtomRegistry.get(environmentShell.hasSnapshotAtom(target.environmentId))
  ) {
    return null;
  }
  return {
    environmentId: target.environmentId,
    platform: target.serverConfig.environment.platform.os,
  };
}

async function resolveWslWorkspace(
  environmentId: EnvironmentId | undefined,
  workspaceRoot: string,
) {
  if (isWslSharePath(workspaceRoot)) return readWslProjectSelection(workspaceRoot);
  const target = readDesktopWslTarget(environmentId);
  if (!target || !environmentId) return null;
  const linuxPath = await window.desktopBridge
    ?.toLocalBackendPath(target.backendId, workspaceRoot)
    .catch(() => null);
  return linuxPath ? { environmentId, linuxPath } : null;
}

/**
 * Opens a folder on this computer as a project in this computer's environment: an
 * existing project opens (and unarchives), a new one is added. Used by `t3 <dir>`
 * activations and folders dropped on the sidebar. `ready` is false until that
 * environment's projects have loaded, so a known folder is not added twice.
 */
export function useOpenLocalWorkspace() {
  const m = useMessages();
  const localEnvironmentId = useAtomValue(localEnvironmentIdAtom);
  const localConnectedWithConfig = useEnvironmentConnectedWithConfig(localEnvironmentId);
  const createProject = useAtomCommand(projectEnvironment.create, { reportFailure: false });
  const updateProject = useOrchestrationCommand(projectEnvironment.update, {
    label: "project unarchive",
  });
  const openThread = useNewThreadHandler();
  const shellHasSnapshot = useEnvironmentShellHasSnapshot(localEnvironmentId);
  const ready = localConnectedWithConfig && shellHasSnapshot;

  const open = (request: DesktopAppActivationRequest) =>
    handleDesktopAppActivationRequest(request, {
      getTarget: (environmentId) =>
        readWorkspaceTarget(environmentId ?? localEnvironmentId ?? undefined),
      resolveWslWorkspace: (workspaceRoot) =>
        resolveWslWorkspace(localEnvironmentId ?? undefined, workspaceRoot),
      findProject: (environmentId, workspaceRoot) =>
        findProjectByPath(
          readProjects().filter((project) => project.environmentId === environmentId),
          workspaceRoot,
        ) ?? null,
      createProject: async (environmentId, workspaceRoot) => {
        const projectId = newProjectId();
        const result = await createProject({
          environmentId,
          input: {
            projectId,
            title: inferProjectTitleFromPath(workspaceRoot),
            workspaceRoot,
            createWorkspaceRootIfMissing: false,
            defaultModelSelection: null,
          },
        });
        if (result._tag === "Failure") {
          const error = squashAtomCommandFailure(result);
          throw error instanceof Error
            ? error
            : new Error(m(msg("G Code could not add the project.")));
        }
        return projectId;
      },
      waitForProject: async (projectRef) => {
        await waitForProject(projectRef);
      },
      openThread: (projectRef) => {
        const project = readProjects().find(
          (candidate) =>
            candidate.environmentId === projectRef.environmentId &&
            candidate.id === projectRef.projectId,
        );
        // Opening an archived project's folder again brings the project back.
        if (project?.archivedAt != null) {
          void updateProject({
            environmentId: projectRef.environmentId,
            input: { projectId: projectRef.projectId, archived: false },
          }).then((result) =>
            reportProjectFailure(m(msg("Failed to unarchive project")), result, m),
          );
        }
        return openThread(projectRef);
      },
    });

  return { ready, open };
}
