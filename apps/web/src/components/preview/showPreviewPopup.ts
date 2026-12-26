import type { ScopedThreadRef } from "@t3tools/contracts/environment";

import { browserMiniPlayerSource, usePreviewMiniPlayerStore } from "~/previewMiniPlayerStore";
import { whenPreviewTabKnown } from "~/previewStateStore";
import {
  startPanelOpen,
  type SurfacePlacement,
  useRightPanelStore,
  withSurfacePlacement,
} from "~/rightPanelStore";

export function showPreviewPopup(
  threadRef: ScopedThreadRef,
  popupTabId: string,
  from: "panel" | "floating",
  placement: SurfacePlacement = "sidebar",
): void {
  const openPanel = startPanelOpen();
  whenPreviewTabKnown(threadRef, popupTabId, () => {
    if (from === "floating") {
      usePreviewMiniPlayerStore.getState().open(threadRef, browserMiniPlayerSource(popupTabId));
    } else {
      openPanel(() =>
        withSurfacePlacement(placement, () =>
          useRightPanelStore.getState().openBrowser(threadRef, popupTabId),
        ),
      );
    }
  });
}
