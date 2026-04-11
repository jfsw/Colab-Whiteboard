const clonePoint = (point) => ({ x: point.x, y: point.y });

const cloneEntity = (entity) => {
  if (!entity) {
    return entity;
  }

  switch (entity.kind) {
    case "stroke":
      return {
        ...entity,
        points: entity.points.map(clonePoint),
      };
    default:
      return { ...entity };
  }
};

export const createEmptyDocumentState = () => ({
  entitiesById: {},
  order: [],
});

export const cloneDocumentState = (documentState) => ({
  entitiesById: Object.fromEntries(
    Object.entries(documentState.entitiesById).map(([id, entity]) => [
      id,
      cloneEntity(entity),
    ]),
  ),
  order: [...documentState.order],
});

export const addEntity = (documentState, entity) => ({
  entitiesById: {
    ...documentState.entitiesById,
    [entity.id]: cloneEntity(entity),
  },
  order: [...documentState.order, entity.id],
});

export const removeEntities = (documentState, ids) => {
  const idSet = new Set(ids);
  const nextEntitiesById = { ...documentState.entitiesById };

  ids.forEach((id) => {
    delete nextEntitiesById[id];
  });

  return {
    entitiesById: nextEntitiesById,
    order: documentState.order.filter((id) => !idSet.has(id)),
  };
};

export const translateEntities = (documentState, ids, dx, dy) => {
  if ((!dx && !dy) || !ids.length) {
    return documentState;
  }

  const idSet = new Set(ids);
  const nextEntitiesById = { ...documentState.entitiesById };

  idSet.forEach((id) => {
    const entity = nextEntitiesById[id];
    if (!entity) {
      return;
    }

    switch (entity.kind) {
      case "stroke":
        nextEntitiesById[id] = {
          ...entity,
          points: entity.points.map((point) => ({
            x: point.x + dx,
            y: point.y + dy,
          })),
        };
        break;

      case "line":
        nextEntitiesById[id] = {
          ...entity,
          x1: entity.x1 + dx,
          y1: entity.y1 + dy,
          x2: entity.x2 + dx,
          y2: entity.y2 + dy,
        };
        break;

      case "rect":
      case "shape":
      case "sticky":
      case "file":
      case "text":
        nextEntitiesById[id] = {
          ...entity,
          x: entity.x + dx,
          y: entity.y + dy,
        };
        break;

      default:
        break;
    }
  });

  return {
    entitiesById: nextEntitiesById,
    order: [...documentState.order],
  };
};

const clampSize = (value) => Math.max(value, 8);

export const resizeEntity = (documentState, entityId, nextBounds) => {
  const entity = documentState.entitiesById[entityId];
  if (!entity) {
    return documentState;
  }

  const normalizedBounds = {
    x: nextBounds.x,
    y: nextBounds.y,
    width: clampSize(nextBounds.width),
    height: clampSize(nextBounds.height),
  };

  const nextEntitiesById = { ...documentState.entitiesById };

  switch (entity.kind) {
    case "shape":
    case "rect":
    case "sticky":
    case "file":
      nextEntitiesById[entityId] = {
        ...entity,
        ...normalizedBounds,
      };
      break;

    case "text": {
      const nextSize = Math.max(10, Math.round(normalizedBounds.height / 1.2));
      nextEntitiesById[entityId] = {
        ...entity,
        x: normalizedBounds.x,
        y: normalizedBounds.y + nextSize,
        size: nextSize,
      };
      break;
    }

    case "line":
      nextEntitiesById[entityId] = {
        ...entity,
        x1: normalizedBounds.x,
        y1: normalizedBounds.y,
        x2: normalizedBounds.x + normalizedBounds.width,
        y2: normalizedBounds.y + normalizedBounds.height,
      };
      break;

    case "stroke": {
      if (!entity.points.length) {
        break;
      }

      let minX = entity.points[0].x;
      let maxX = entity.points[0].x;
      let minY = entity.points[0].y;
      let maxY = entity.points[0].y;
      entity.points.forEach((point) => {
        minX = Math.min(minX, point.x);
        maxX = Math.max(maxX, point.x);
        minY = Math.min(minY, point.y);
        maxY = Math.max(maxY, point.y);
      });

      const currentWidth = Math.max(maxX - minX, 1);
      const currentHeight = Math.max(maxY - minY, 1);
      const scaleX = normalizedBounds.width / currentWidth;
      const scaleY = normalizedBounds.height / currentHeight;

      nextEntitiesById[entityId] = {
        ...entity,
        points: entity.points.map((point) => ({
          x: normalizedBounds.x + (point.x - minX) * scaleX,
          y: normalizedBounds.y + (point.y - minY) * scaleY,
        })),
      };
      break;
    }

    default:
      break;
  }

  return {
    entitiesById: nextEntitiesById,
    order: [...documentState.order],
  };
};
