import {
  closestCenter,
  DndContext,
  DragOverlay,
  pointerWithin,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
  type DropAnimation,
} from "@dnd-kit/core";
import type { ScopedThreadRef } from "@t3tools/contracts/environment";
import { createContext, type ReactNode, use, useLayoutEffect, useRef, useState } from "react";

import { SidebarPointerSensor } from "./Sidebar.pointer";
import { useOwnerWindow } from "../lib/ownerWindow";

import {
  type RightPanelSurface,
  selectThreadRightPanelState,
  type SurfacePlacement,
  surfacesInPlacement,
  useRightPanelStore,
} from "../rightPanelStore";

// `touchNone` keeps the same start distance for a finger as for a mouse.
export const TAB_SENSOR_OPTIONS = {
  distance: 6,
  touchNone: true,
  ignoreLoneMove: true,
  commitReleasePosition: true,
  onAttach: () => {},
  onFinish: () => {},
};

const PANE_DROPPABLE_PREFIX = "workspace-tab-pane:";
const INTRA_STRIP_VERTICAL_SLOP_PX = 28;

export function paneDroppableId(placement: SurfacePlacement): string {
  return `${PANE_DROPPABLE_PREFIX}${placement}`;
}

export interface WorkspaceTabDragData {
  readonly kind: "tab";
  readonly placement: SurfacePlacement;
  readonly surface: RightPanelSurface;
  readonly title: string;
}

export interface WorkspacePaneDropData {
  readonly kind: "pane";
  readonly placement: SurfacePlacement;
}

export interface ActiveWorkspaceTabDrag {
  readonly surface: RightPanelSurface;
  readonly title: string;
  readonly sourcePlacement: SurfacePlacement;
  readonly draggedIds: readonly string[];
}

interface RegisteredPaneInfo {
  readonly selectedIds: readonly string[];
  readonly onClearSelection: () => void;
}

export interface WorkspaceTabDndContextValue {
  readonly activeDrag: ActiveWorkspaceTabDrag | null;
  readonly overPlacement: SurfacePlacement | null;
  readonly registerPane: (placement: SurfacePlacement, info: RegisteredPaneInfo) => () => void;
}

const WorkspaceTabDndContext = createContext<WorkspaceTabDndContextValue | null>(null);

export function useWorkspaceTabDnd(): WorkspaceTabDndContextValue | null {
  return use(WorkspaceTabDndContext);
}

function readDragData(data: Record<string, unknown> | undefined): WorkspaceTabDragData | null {
  if (!data || data.kind !== "tab" || typeof data.placement !== "string") return null;
  return data as unknown as WorkspaceTabDragData;
}

function readDropPlacement(data: Record<string, unknown> | undefined): SurfacePlacement | null {
  if (!data) return null;
  if (
    (data.kind === "tab" || data.kind === "pane") &&
    (data.placement === "main" || data.placement === "bottom" || data.placement === "sidebar")
  ) {
    return data.placement;
  }
  return null;
}

const tabStripCollisionDetection: CollisionDetection = (args) => {
  const pointerCollisions = pointerWithin(args);
  if (pointerCollisions.length > 0) {
    const tabCollisions = pointerCollisions.filter(
      (collision) => collision.data?.droppableContainer?.data?.current?.kind === "tab",
    );
    return tabCollisions.length > 0 ? tabCollisions : pointerCollisions;
  }

  const activeData = readDragData(args.active.data.current);
  if (!activeData || !args.pointerCoordinates) return [];
  const sourcePaneId = paneDroppableId(activeData.placement);
  const sourcePaneRect = args.droppableRects.get(sourcePaneId);
  if (
    !sourcePaneRect ||
    args.pointerCoordinates.y < sourcePaneRect.top - INTRA_STRIP_VERTICAL_SLOP_PX ||
    args.pointerCoordinates.y > sourcePaneRect.bottom + INTRA_STRIP_VERTICAL_SLOP_PX
  ) {
    return [];
  }

  const samePaneTabs = args.droppableContainers.filter((container) => {
    const data = container.data.current;
    return data?.kind === "tab" && data.placement === activeData.placement;
  });
  return samePaneTabs.length > 0
    ? closestCenter({ ...args, droppableContainers: samePaneTabs })
    : [];
};

export function WorkspaceTabDndProvider(props: {
  readonly threadRef: ScopedThreadRef | null;
  readonly tabMotionDurationMs: number;
  readonly children: ReactNode;
}) {
  const sensors = useSensors(useSensor(SidebarPointerSensor, TAB_SENSOR_OPTIONS));
  const paneRegistryRef = useRef<Map<SurfacePlacement, RegisteredPaneInfo>>(new Map());
  const [activeDrag, setActiveDrag] = useState<ActiveWorkspaceTabDrag | null>(null);
  const [overPlacement, setOverPlacement] = useState<SurfacePlacement | null>(null);

  const ownerDocument = useOwnerWindow().document;
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- marks the document root while dragging tabs so preview frames do not steal pointer events
  useLayoutEffect(() => {
    if (activeDrag === null) return;
    ownerDocument.documentElement.setAttribute("data-workspace-tab-dragging", "true");
    return () => {
      ownerDocument.documentElement.removeAttribute("data-workspace-tab-dragging");
    };
  }, [activeDrag, ownerDocument]);

  const registerPane = (placement: SurfacePlacement, info: RegisteredPaneInfo) => {
    paneRegistryRef.current.set(placement, info);
    return () => {
      if (paneRegistryRef.current.get(placement) === info) {
        paneRegistryRef.current.delete(placement);
      }
    };
  };

  const handleDragStart = (event: DragStartEvent) => {
    const data = readDragData(event.active.data.current);
    if (!data) return;
    const pane = paneRegistryRef.current.get(data.placement);
    const activeId = String(event.active.id);
    const draggedIds =
      pane && pane.selectedIds.includes(activeId) ? [...pane.selectedIds] : [activeId];
    if (pane && !pane.selectedIds.includes(activeId)) {
      pane.onClearSelection();
    }
    setActiveDrag({
      surface: data.surface,
      title: data.title,
      sourcePlacement: data.placement,
      draggedIds,
    });
    setOverPlacement(data.placement);
  };

  const handleDragOver = (event: DragOverEvent) => {
    const nextPlacement = readDropPlacement(event.over?.data.current);
    setOverPlacement((current) => (current === nextPlacement ? current : nextPlacement));
  };

  const resetDrag = () => {
    setActiveDrag(null);
    setOverPlacement(null);
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const currentDrag = activeDrag;
    resetDrag();
    if (!props.threadRef || !currentDrag || !event.over) return;
    const overData = event.over.data.current;
    const targetPlacement = readDropPlacement(overData);
    if (!targetPlacement) return;

    const store = useRightPanelStore.getState();
    if (targetPlacement === currentDrag.sourcePlacement) {
      if (overData?.kind === "tab") {
        const targetId = String(event.over.id);
        if (!currentDrag.draggedIds.includes(targetId)) {
          store.moveSurfaces(props.threadRef, currentDrag.draggedIds, targetId);
        }
      } else if (overData?.kind === "pane") {
        store.moveSurfacesToPane(props.threadRef, currentDrag.draggedIds, targetPlacement);
      }
      return;
    }

    const panelState = selectThreadRightPanelState(store.byThreadKey, props.threadRef);
    const targetSurfaces = surfacesInPlacement(panelState, targetPlacement);
    const overId = String(event.over.id);
    const insertIndex =
      overData?.kind === "tab"
        ? (() => {
            const index = targetSurfaces.findIndex((surface) => surface.id === overId);
            return index >= 0 ? index : targetSurfaces.length;
          })()
        : targetSurfaces.length;
    store.moveSurfacesToPane(props.threadRef, currentDrag.draggedIds, targetPlacement, insertIndex);
    paneRegistryRef.current.get(currentDrag.sourcePlacement)?.onClearSelection();
  };

  const reduceMotion =
    props.tabMotionDurationMs <= 0 ||
    (typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const dropAnimation: DropAnimation | null = reduceMotion
    ? null
    : {
        duration: Math.min(props.tabMotionDurationMs, 180),
        easing: "cubic-bezier(0.2, 0.75, 0.25, 1)",
      };

  return (
    <WorkspaceTabDndContext value={{ activeDrag, overPlacement, registerPane }}>
      <DndContext
        sensors={sensors}
        collisionDetection={tabStripCollisionDetection}
        onDragStart={handleDragStart}
        onDragOver={handleDragOver}
        onDragEnd={handleDragEnd}
        onDragCancel={resetDrag}
      >
        {props.children}
        <DragOverlay dropAnimation={dropAnimation}>
          {activeDrag ? (
            <div
              data-workspace-tab-drag-overlay
              className="pointer-events-none flex h-7 max-w-44 items-center gap-1.5 rounded-md border border-border/80 bg-background/95 px-2.5 text-xs font-medium text-foreground shadow-md backdrop-blur-sm"
            >
              <span className="min-w-0 truncate">{activeDrag.title}</span>
              {activeDrag.draggedIds.length > 1 ? (
                <span className="shrink-0 rounded bg-primary/15 px-1 py-0.5 text-3xs font-semibold text-primary tabular-nums">
                  +{activeDrag.draggedIds.length - 1}
                </span>
              ) : null}
            </div>
          ) : null}
        </DragOverlay>
      </DndContext>
    </WorkspaceTabDndContext>
  );
}
