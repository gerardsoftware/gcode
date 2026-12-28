import { thrownErrorMessage } from "@t3tools/client-runtime/errors";
import { msg, T, useGT, useMessages } from "gt-react";
import { T3_CODE_REPOSITORY, T3_CODE_UPSTREAM_TAG } from "@t3tools/shared/buildProvenance";

import { useCopyToClipboard } from "../../hooks/useCopyToClipboard";
import { useRunningAppVersion } from "../../state/desktopUpdate";
import { InlineButton } from "../ui/button";
import { stackedThreadToast, toastManager } from "../ui/toast";
import { SharedTooltipTrigger } from "../ui/shared-tooltip";

export function AboutVersionTitle({
  upstreamTag = T3_CODE_UPSTREAM_TAG,
}: {
  readonly upstreamTag?: string;
}) {
  const gt = useGT();
  const messages = useMessages();
  const version = useRunningAppVersion();
  const { copyToClipboard } = useCopyToClipboard<void>({
    target: {
      target: "version",
      unavailableMessage: msg("Clipboard API is unavailable while copying version."),
      failureMessage: msg("Failed to copy version to the clipboard."),
    },
    onError: (error) => {
      toastManager.add(
        stackedThreadToast({
          type: "error",
          title: gt`Could not copy version`,
          description: thrownErrorMessage(error, messages),
        }),
      );
    },
  });

  return (
    <span className="inline-flex flex-wrap items-baseline gap-x-2 gap-y-1">
      <span>
        <T>Version</T>
      </span>
      <code className="text-2xs font-medium">
        <SharedTooltipTrigger
          render={
            <InlineButton
              tone="muted"
              aria-label={gt`Copy version ${{ version }}`}
              onClick={() => copyToClipboard(version, undefined)}
            >
              {version}
            </InlineButton>
          }
          label={
            <>
              <T>Copy version</T>
            </>
          }
        />
      </code>
      {upstreamTag ? (
        <a
          className="text-xs font-normal text-muted-foreground underline underline-offset-2"
          href={`${T3_CODE_REPOSITORY}/releases/tag/${encodeURIComponent(upstreamTag)}`}
          target="_blank"
          rel="noreferrer"
        >
          {gt`Based on T3 Code ${{ version: upstreamTag }}`}
        </a>
      ) : null}
    </span>
  );
}
