import { isElementOfAnyWindow } from "../../lib/ownerWindow";
import type { SurfacePlacement } from "../../rightPanelStore";

export type PreviewAction =
  | "toggle-panel"
  | "refresh"
  | "back"
  | "forward"
  | "focus-url"
  | "zoom-in"
  | "zoom-out"
  | "reset-zoom"
  | "find";

const EVENT_NAME = "t3code:preview-action";

interface PreviewActionEvent {
  readonly action: PreviewAction;
  readonly origin?: Element;
}

export function dispatchPreviewAction(action: PreviewAction, source?: Element | Window): void {
  if (typeof window === "undefined") return;
  const target = source ?? window;
  const fromElement = isElementOfAnyWindow(target);
  const origin = fromElement ? target : undefined;
  const view = fromElement ? (target.ownerDocument.defaultView ?? window) : target;
  view.dispatchEvent(
    new CustomEvent<PreviewActionEvent>(EVENT_NAME, {
      detail: origin ? { action, origin } : { action },
    }),
  );
}

export function subscribePreviewAction(
  listener: (action: PreviewAction, origin?: Element) => void,
  view?: Window,
): () => void {
  if (typeof window === "undefined") return () => {};
  const target = view ?? window;
  const handler = (event: Event) => {
    const detail = (event as CustomEvent<PreviewActionEvent>).detail;
    if (typeof detail?.action === "string") listener(detail.action, detail.origin);
  };
  target.addEventListener(EVENT_NAME, handler);
  return () => target.removeEventListener(EVENT_NAME, handler);
}

interface PreviewActionViews {
  readonly visible: Map<HTMLElement, (action: PreviewAction) => void>;
  lastInteracted: HTMLElement | undefined;
}

const viewsByWindow = new WeakMap<
  Window,
  PreviewActionViews & { readonly unsubscribe: () => void }
>();

const desktopActions = new Map<string, PreviewAction>([
  ["preview.focusUrl", "focus-url"],
  ["preview.zoomIn", "zoom-in"],
  ["preview.zoomOut", "zoom-out"],
  ["preview.resetZoom", "reset-zoom"],
  ["preview.find", "find"],
]);

function findView(views: PreviewActionViews, target: Element | null): HTMLElement | undefined {
  if (!target) return undefined;
  // The hosted Electron webview lives outside the panel DOM.
  const viewport = target.closest<HTMLElement>("[data-preview-viewport]");
  if (viewport) {
    return [...views.visible.keys()].find(
      (view) => view.dataset.previewRuntimeTab === viewport.dataset.previewViewport,
    );
  }
  const panel = target.closest("[data-preview-panel-mode]");
  return [...views.visible.keys()].find(
    (view) => view.contains(target) || target.contains(view) || panel?.contains(view),
  );
}

function activeView(owner: Window, views: PreviewActionViews): HTMLElement | undefined {
  const { activeElement, body } = owner.document;
  const focusedView = findView(views, activeElement === body ? null : activeElement);
  // A floating webview handles its own navigation and must not drive another view.
  if (focusedView || activeElement?.closest("[data-preview-viewport]")) return focusedView;
  return views.lastInteracted ?? views.visible.keys().next().value;
}

export function getPreviewActionPlacement(owner: Window = window): SurfacePlacement | undefined {
  const views = viewsByWindow.get(owner);
  const placement = views && activeView(owner, views)?.dataset.previewPlacement;
  return placement === "main" || placement === "bottom" || placement === "sidebar"
    ? placement
    : undefined;
}

/** View actions have one recipient even when both the main and sidebar browsers are visible. */
export function registerPreviewActionView(
  view: HTMLElement,
  listener: (action: PreviewAction) => void,
): () => void {
  const owner = view.ownerDocument.defaultView;
  if (!owner) return () => {};
  let views = viewsByWindow.get(owner);
  if (!views) {
    const visible: PreviewActionViews["visible"] = new Map();
    const routeToView = (action: PreviewAction, origin?: Element) => {
      if (action === "toggle-panel") return;
      const current = viewsByWindow.get(owner);
      if (!current) return;
      const target = origin ? findView(current, origin) : activeView(owner, current);
      if (target) visible.get(target)?.(action);
    };
    const unsubscribe = subscribePreviewAction(routeToView, owner);
    // An Electron guest forwards its shortcuts through the main window's menu channel.
    const unsubscribeMenu = (owner === window ? window.desktopBridge : undefined)?.onMenuAction(
      (action) => {
        const previewAction = desktopActions.get(action);
        if (previewAction) routeToView(previewAction);
      },
    );
    views = {
      visible,
      lastInteracted: undefined,
      unsubscribe: () => {
        unsubscribe();
        unsubscribeMenu?.();
      },
    };
    viewsByWindow.set(owner, views);
  }
  const registered = views;
  const markInteraction = () => {
    registered.lastInteracted = view;
  };
  registered.visible.set(view, listener);
  view.addEventListener("focusin", markInteraction);
  view.addEventListener("pointerdown", markInteraction, true);
  return () => {
    registered.visible.delete(view);
    if (registered.lastInteracted === view) registered.lastInteracted = undefined;
    view.removeEventListener("focusin", markInteraction);
    view.removeEventListener("pointerdown", markInteraction, true);
    if (registered.visible.size === 0) {
      viewsByWindow.delete(owner);
      registered.unsubscribe();
    }
  };
}
