import { createEntityId } from "./createEntityId";

export const createLineDraft = ({
  point,
  color,
  size,
  style = "solid",
  arrow = "none",
}) => ({
  id: createEntityId("line"),
  kind: "line",
  color,
  size,
  style,
  arrow,
  x1: point.x,
  y1: point.y,
  x2: point.x,
  y2: point.y,
});

export const updateLineDraft = (draft, point) => ({
  ...draft,
  x2: point.x,
  y2: point.y,
});

export const finalizeLineEntity = (draft) => {
  const length = Math.hypot(draft.x2 - draft.x1, draft.y2 - draft.y1);
  // Ignore click-only interactions that do not create a visible line segment.
  return length > 2 ? draft : null;
};
