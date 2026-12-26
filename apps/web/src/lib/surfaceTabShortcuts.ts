import type { SurfacePlacement, ThreadRightPanelState } from "../rightPanelStore";
import { isElementOfAnyWindow } from "./ownerWindow";
import { getTerminalFocusOwner } from "./terminalFocus";

export function focusedSurfacePlacement(
  target: EventTarget | boolean | null,
): SurfacePlacement | undefined {
  if (typeof target === "boolean" || !isElementOfAnyWindow(target)) return undefined;
  if (target.closest("[data-workspace-bottom-pane]")) return "bottom";
  if (
    target.closest(
      "[data-thread-surface-tab-panel], [data-right-panel-tabbar]:not([data-thread-tab-titlebar])",
    )
  )
    return "main";
  if (
    target.closest(
      '[data-workspace-area="panel"], [data-right-panel-tabbar][data-thread-tab-titlebar]',
    )
  )
    return "sidebar";
  return undefined;
}

export function surfaceTabShortcutContext(
  target: EventTarget | null,
  panel: ThreadRightPanelState,
  doc: Document = document,
) {
  const focused = focusedSurfacePlacement(target);
  const inWorkspace =
    focused !== undefined ||
    (isElementOfAnyWindow(target) && target.closest("[data-chat-column]") !== null) ||
    target === doc.body;
  const sidebar = focused === "sidebar" || (panel.isOpen && panel.maximized === true);
  const mainCount = panel.mainSurfaceIds?.length ?? 0;
  const bottomCount = panel.bottomSurfaceIds?.length ?? 0;
  const sidebarCount = panel.surfaces.length - mainCount - bottomCount;
  const tabCount = sidebar
    ? panel.isOpen
      ? sidebarCount
      : 0
    : focused === "bottom"
      ? bottomCount
      : mainCount;
  return {
    surfaceTabNavigation: inWorkspace && getTerminalFocusOwner(doc) !== "drawer" && tabCount > 0,
    surfaceTabReturn:
      inWorkspace && (mainCount > 0 || focused === "bottom" || (sidebar && panel.isOpen)),
  };
}
