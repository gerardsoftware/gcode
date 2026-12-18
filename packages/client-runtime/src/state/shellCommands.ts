import { WS_METHODS, type EnvironmentId, type LaunchEditorInput } from "@t3tools/contracts";
import * as Effect from "effect/Effect";
import { Atom, type AtomRegistry } from "effect/reactivity";

import { createEnvironmentRpcCommand } from "./runtime.ts";
import type { EnvironmentRegistry } from "../connection/registry.ts";
import { requestGuarded } from "../rpc/client.ts";

export function createShellEnvironmentAtoms<R, E>(
  runtime: Atom.AtomRuntime<EnvironmentRegistry | R, E>,
  openOnDesktop?: (
    input: LaunchEditorInput,
    registry: AtomRegistry.AtomRegistry,
    environmentId: EnvironmentId,
  ) => Effect.Effect<boolean>,
) {
  return {
    openInEditor: createEnvironmentRpcCommand(runtime, {
      label: "environment-data:shell:open-in-editor",
      tag: WS_METHODS.shellOpenInEditor,
      execute: (input, registry, environmentId) =>
        Effect.flatMap(
          openOnDesktop?.(input, registry, environmentId) ?? Effect.succeed(false),
          (opened) => (opened ? Effect.void : requestGuarded(WS_METHODS.shellOpenInEditor, input)),
        ),
    }),
  };
}
