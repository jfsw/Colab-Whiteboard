import {
  ALargeSmall,
  Eraser,
  FilePlusCorner,
  Highlighter,
  MousePointer2,
  MoveRight,
  PencilLine,
  Square,
  StickyNote,
} from "lucide-react";

export const TOOL_BUTTONS = [
  { id: "select", title: "Select", Icon: MousePointer2 },
  { id: "highlighter", title: "Highlighter", Icon: Highlighter },
  { id: "brush", title: "Brush", Icon: PencilLine },
  { id: "eraser", title: "Eraser", Icon: Eraser },
  { id: "shape", title: "Shapes", Icon: Square },
  { id: "line", title: "Line", Icon: MoveRight },
  { id: "text", title: "Text", Icon: ALargeSmall },
  { id: "sticky", title: "Sticky note", Icon: StickyNote },
  { id: "file", title: "File", Icon: FilePlusCorner },
];

export const SHAPE_OPTIONS = ["rectangle", "ellipse", "triangle", "arrow"];
export const LINE_STYLE_OPTIONS = ["solid", "dashed", "dotted"];
export const LINE_ARROW_OPTIONS = ["none", "start", "end", "both"];
export const TEXT_SIZE_OPTIONS = [14, 18, 24, 32];
export const TEXT_WEIGHT_OPTIONS = ["regular", "bold", "italic"];
export const TEXT_ALIGN_OPTIONS = ["left", "center", "right"];
export const STICKY_SIZE_OPTIONS = ["S", "M", "L"];

export const FILE_ACTIONS = [
  { label: "Image", title: "Upload image" },
  { label: "PDF", title: "Upload PDF" },
  { label: "Link", title: "Attach link" },
];
