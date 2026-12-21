const clamp = (value, min, max) => Math.min(Math.max(value, min), max);

export const normalizeRect = (start, end) => ({
  x: Math.min(start.x, end.x),
  y: Math.min(start.y, end.y),
  width: Math.abs(end.x - start.x),
  height: Math.abs(end.y - start.y),
});

export const rectContainsPoint = (rect, point) =>
  point.x >= rect.x &&
  point.y >= rect.y &&
  point.x <= rect.x + rect.width &&
  point.y <= rect.y + rect.height;

export const rectIntersectsRect = (a, b) =>
  a.x <= b.x + b.width &&
  a.x + a.width >= b.x &&
  a.y <= b.y + b.height &&
  a.y + a.height >= b.y;

// Used by stroke/line hit-testing to allow near-click selection with tolerance.
const distanceToSegment = (point, start, end) => {
  const dx = end.x - start.x;
  const dy = end.y - start.y;

  if (dx === 0 && dy === 0) {
    return Math.hypot(point.x - start.x, point.y - start.y);
  }

  const t =
    ((point.x - start.x) * dx + (point.y - start.y) * dy) / (dx * dx + dy * dy);
  const clampedT = clamp(t, 0, 1);
  const closestX = start.x + clampedT * dx;
  const closestY = start.y + clampedT * dy;

  return Math.hypot(point.x - closestX, point.y - closestY);
};

export const getEntityBounds = (entity) => {
  switch (entity.kind) {
    case "stroke": {
      if (!entity.points.length) {
        return { x: entity.x || 0, y: entity.y || 0, width: 0, height: 0 };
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

      const pad = (entity.size || 1) / 2;
      return {
        x: minX - pad,
        y: minY - pad,
        width: maxX - minX + pad * 2,
        height: maxY - minY + pad * 2,
      };
    }

    case "line": {
      const minX = Math.min(entity.x1, entity.x2);
      const minY = Math.min(entity.y1, entity.y2);
      const maxX = Math.max(entity.x1, entity.x2);
      const maxY = Math.max(entity.y1, entity.y2);
      const pad = (entity.size || 1) / 2;
      return {
        x: minX - pad,
        y: minY - pad,
        width: maxX - minX + pad * 2,
        height: maxY - minY + pad * 2,
      };
    }

    case "rect":
    case "shape":
    case "sticky":
    case "file":
      return {
        x: entity.x,
        y: entity.y,
        width: entity.width,
        height: entity.height,
      };

    case "text":
      return {
        x: entity.x,
        y: entity.y - (entity.size || 18),
        width: Math.max(
          (entity.text?.length || 4) * ((entity.size || 18) * 0.5),
          50,
        ),
        height: (entity.size || 18) * 1.2,
      };

    default:
      return { x: 0, y: 0, width: 0, height: 0 };
  }
};

export const hitEntity = (entity, point, tolerance = 8) => {
  switch (entity.kind) {
    case "stroke": {
      if (entity.points.length < 2) {
        return false;
      }

      const hitTolerance = tolerance + (entity.size || 1) / 2;
      for (let index = 1; index < entity.points.length; index += 1) {
        const distance = distanceToSegment(
          point,
          entity.points[index - 1],
          entity.points[index],
        );

        if (distance <= hitTolerance) {
          return true;
        }
      }

      return false;
    }

    case "line": {
      const distance = distanceToSegment(
        point,
        { x: entity.x1, y: entity.y1 },
        { x: entity.x2, y: entity.y2 },
      );
      return distance <= tolerance + (entity.size || 1) / 2;
    }

    default:
      return rectContainsPoint(getEntityBounds(entity), point);
  }
};

export const hitTopEntityId = (documentState, point) => {
  // Iterate from end so visual top-most entities are selected first.
  for (
    let orderIndex = documentState.order.length - 1;
    orderIndex >= 0;
    orderIndex -= 1
  ) {
    const entityId = documentState.order[orderIndex];
    const entity = documentState.entitiesById[entityId];
    if (!entity) {
      continue;
    }

    if (hitEntity(entity, point)) {
      return entityId;
    }
  }

  return null;
};
