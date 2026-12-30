import type { SVGProps } from "react";

import { G_CODE_MARK_PATH } from "./gCodeMarkPath";

export function GCodeMark(props: SVGProps<SVGSVGElement>) {
  return (
    <svg {...props} viewBox="1 2 8 10" xmlns="http://www.w3.org/2000/svg">
      <path d={G_CODE_MARK_PATH} fill="currentColor" />
    </svg>
  );
}
