import { createEntityId } from "./createEntityId";

export const createBrushDraft = ({ point, color, size, opacity = 1 }) => ({
  id: createEntityId("stroke"),
  kind: "stroke",
  mode: "brush",
  color,
  size,
  opacity,
  points: [point],
});

export const appendBrushPoint = (draft, point) => ({
  ...draft,
  points: [...draft.points, point],
});

export const finalizeBrushEntity = (draft) =>
  draft.points.length > 1 ? draft : null;
