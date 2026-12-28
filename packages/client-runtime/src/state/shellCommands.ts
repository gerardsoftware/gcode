import { WS_METHODS } from "@t3tools/contracts/rpc";
import * as Atom from "effect/reactivity/Atom";
import type { EnvironmentId } from "@t3tools/contracts/baseSchemas";
import type { LaunchEditorInput } from "@t3tools/contracts/editor";
import * as Effect from "effect/Effect";
import type * as AtomRegistry from "effect/reactivity/AtomRegistry";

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
