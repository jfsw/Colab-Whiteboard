import { createEntityId } from "./createEntityId";
import { normalizeRect } from "./entityMath";

export const createShapeDraft = ({
  point,
  color,
  size,
  shapeType = "rectangle",
}) => ({
  id: createEntityId("shape"),
  kind: "shape",
  shapeType,
  color,
  size,
  start: point,
  end: point,
});

export const updateShapeDraft = (draft, point) => ({
  ...draft,
  end: point,
});

export const finalizeShapeEntity = (draft) => {
  const rect = normalizeRect(draft.start, draft.end);
  // Ignore near-zero drags that should not produce a persisted shape.
  if (rect.width < 2 && rect.height < 2) {
    return null;
  }

  return {
    id: draft.id,
    kind: "shape",
    shapeType: draft.shapeType || "rectangle",
    x: rect.x,
    y: rect.y,
    width: Math.max(rect.width, 2),
    height: Math.max(rect.height, 2),
    color: draft.color,
    size: draft.size,
  };
};
