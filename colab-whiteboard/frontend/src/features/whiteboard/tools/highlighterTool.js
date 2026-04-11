import {
  appendBrushPoint,
  createBrushDraft,
  finalizeBrushEntity,
} from "./brushTool";

export const createHighlighterDraft = ({
  point,
  color,
  size,
  opacity = 0.35,
}) =>
  createBrushDraft({
    point,
    color,
    size: Math.max(size * 1.6, 6),
    opacity,
  });

export const appendHighlighterPoint = appendBrushPoint;

export const finalizeHighlighterEntity = (draft) => {
  const entity = finalizeBrushEntity(draft);
  if (!entity) {
    return null;
  }

  return {
    ...entity,
    mode: "highlighter",
    opacity: draft.opacity ?? 0.35,
  };
};
