import type { EnvironmentId, ThreadId } from "@t3tools/contracts/baseSchemas";
import { createContext, useContext } from "react";

export type ThreadInspectorPreviewTarget =
  | { readonly type: "file"; readonly path: string; readonly line?: number | undefined }
  | {
      readonly type: "thread";
      readonly environmentId: EnvironmentId;
      readonly threadId: ThreadId;
      readonly title: string;
      readonly fromAgents?: boolean;
    }
  | {
      readonly type: "linkedThread";
      readonly viaEnvironmentId: EnvironmentId;
      readonly environmentId: EnvironmentId;
      readonly threadId: ThreadId;
      readonly label: string;
      readonly title?: string | undefined;
      readonly fromAgents?: boolean;
    }
  | {
      readonly type: "localPreview";
      readonly environmentId: EnvironmentId;
      readonly url: string;
    };

/**
 * Provided inside thread workspaces so links open as tabs. Standalone screens push a new route.
 */
export const ThreadInspectorPreviewContext = createContext<
  ((target: ThreadInspectorPreviewTarget) => void) | null
>(null);

export function useThreadInspectorPreviewOpener():
  | ((target: ThreadInspectorPreviewTarget) => void)
  | null {
  return useContext(ThreadInspectorPreviewContext);
}
