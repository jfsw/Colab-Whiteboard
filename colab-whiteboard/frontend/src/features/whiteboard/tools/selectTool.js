import {
  getEntityBounds,
  hitTopEntityId,
  normalizeRect,
  rectIntersectsRect,
} from "./entityMath";

export const createMarqueeDraft = (point) => ({
  start: point,
  end: point,
});

export const updateMarqueeDraft = (draft, point) => ({
  ...draft,
  end: point,
});

export const resolveMarqueeSelection = (documentState, marqueeDraft) => {
  const marqueeRect = normalizeRect(marqueeDraft.start, marqueeDraft.end);

  // Treat tiny drags as clicks to avoid accidental marquee selections.
  if (marqueeRect.width < 2 && marqueeRect.height < 2) {
    return [];
  }

  return documentState.order.filter((entityId) => {
    const entity = documentState.entitiesById[entityId];
    if (!entity) {
      return false;
    }

    return rectIntersectsRect(getEntityBounds(entity), marqueeRect);
  });
};

export const hitSelectionTarget = (documentState, point) =>
  hitTopEntityId(documentState, point);
