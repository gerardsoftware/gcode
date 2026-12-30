import { createContext, use } from "react";

import type { SurfacePlacement } from "../rightPanelStore";

export const PanePlacementContext = createContext<SurfacePlacement | undefined>(undefined);

export function usePanePlacement(): SurfacePlacement | undefined {
  return use(PanePlacementContext);
}
