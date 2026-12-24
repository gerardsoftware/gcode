import { EnvironmentId, ProjectId, ThreadId } from "@t3tools/contracts/baseSchemas";
import { describe, expect, it, vi } from "vite-plus/test";

import {
  handleDesktopAppActivationRequest,
  type DesktopAppActivationDependencies,
} from "./desktopAppActivation";

const environmentId = EnvironmentId.make("primary");
const existingProjectId = ProjectId.make("project-existing");
const createdProjectId = ProjectId.make("project-created");
const threadId = ThreadId.make("thread-1");
const request = {
  version: 1,
  requestId: "request-1",
  type: "open-workspace",
  workspaceRoot: "/workspace/project",
  platform: "linux",
} as const;

function dependencies(
  overrides: Partial<DesktopAppActivationDependencies> = {},
): DesktopAppActivationDependencies {
  return {
    getTarget: () => ({ environmentId, platform: "linux" }),
    resolveWslWorkspace: async () => null,
    findProject: () => ({
      id: existingProjectId,
      environmentId,
      workspaceRoot: request.workspaceRoot,
    }),
    createProject: vi.fn(async () => createdProjectId),
    waitForProject: vi.fn(async () => undefined),
    openThread: vi.fn(async () => ({ threadId })),
    ...overrides,
  };
}

describe("desktop app activation", () => {
  it("routes dropped WSL folders before looking up or creating the project", async () => {
    const wsl = EnvironmentId.make("ubuntu");
    const unc = {
      ...request,
      workspaceRoot: "\\\\wsl$\\Ubuntu\\home\\me\\repo",
      platform: "win32",
    } as const;
    const deps = dependencies({
      getTarget: (id) =>
        id === wsl
          ? { environmentId: wsl, platform: "linux" }
          : { environmentId, platform: "windows" },
      findProject: () => null,
    });
    expect(await handleDesktopAppActivationRequest(unc, deps)).toMatchObject({ ok: false });
    expect(deps.createProject).not.toHaveBeenCalled();
    const result = await handleDesktopAppActivationRequest(unc, {
      ...deps,
      resolveWslWorkspace: async () => ({ environmentId: wsl, linuxPath: "/home/me/repo" }),
    });
    expect(result.ok).toBe(true);
    expect(deps.createProject).toHaveBeenCalledWith(wsl, "/home/me/repo");
    expect(deps.openThread).toHaveBeenCalledWith({
      environmentId: wsl,
      projectId: createdProjectId,
    });
  });

  it("waits for a created project before it opens the thread", async () => {
    const order: string[] = [];
    const deps = dependencies({
      findProject: () => null,
      createProject: vi.fn(async () => {
        order.push("create");
        return createdProjectId;
      }),
      waitForProject: vi.fn(async () => {
        order.push("project-event");
      }),
      openThread: vi.fn(async () => {
        order.push("open-thread");
        return { threadId };
      }),
    });

    const response = await handleDesktopAppActivationRequest(request, deps);

    expect(order).toEqual(["create", "project-event", "open-thread"]);
    expect(response).toMatchObject({ ok: true, projectId: createdProjectId });
  });
});
