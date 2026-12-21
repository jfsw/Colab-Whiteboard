const samplePoints = (points, maxPoints = 90) => {
  if (!Array.isArray(points) || points.length <= maxPoints) {
    return Array.isArray(points) ? points : [];
  }

  const step = Math.ceil(points.length / maxPoints);
  return points.filter((_, index) => index % step === 0);
};

export const buildBoardPreviewBackground = (board) => {
  const entitiesById = board?.content?.documentState?.entitiesById;
  if (!entitiesById || typeof entitiesById !== "object") {
    return "";
  }

  const segments = [];

  Object.values(entitiesById).forEach((entity) => {
    if (!entity || typeof entity !== "object") {
      return;
    }

    if (entity.kind === "stroke" && Array.isArray(entity.points)) {
      const points = samplePoints(entity.points).filter(
        (point) => Number.isFinite(point?.x) && Number.isFinite(point?.y),
      );

      if (points.length > 1) {
        segments.push({
          type: "polyline",
          points,
          color: entity.color || "#111111",
          opacity: Number.isFinite(entity.opacity) ? entity.opacity : 1,
          size: Number.isFinite(entity.size) ? entity.size : 2,
        });
      }
      return;
    }

    const hasRect =
      Number.isFinite(entity.x) &&
      Number.isFinite(entity.y) &&
      Number.isFinite(entity.width) &&
      Number.isFinite(entity.height);

    if (hasRect) {
      segments.push({
        type: "rect",
        x: entity.x,
        y: entity.y,
        width: Math.max(8, entity.width),
        height: Math.max(8, entity.height),
        color: entity.color || "#111111",
        opacity: Number.isFinite(entity.opacity) ? entity.opacity : 1,
        size: Number.isFinite(entity.size) ? entity.size : 2,
      });
    }
  });

  if (!segments.length) {
    return "";
  }

  const collectedPoints = [];
  segments.forEach((segment) => {
    if (segment.type === "polyline") {
      segment.points.forEach((point) => collectedPoints.push(point));
      return;
    }

    collectedPoints.push({ x: segment.x, y: segment.y });
    collectedPoints.push({
      x: segment.x + segment.width,
      y: segment.y + segment.height,
    });
  });

  const bounds = collectedPoints.reduce(
    (acc, point) => ({
      minX: Math.min(acc.minX, point.x),
      minY: Math.min(acc.minY, point.y),
      maxX: Math.max(acc.maxX, point.x),
      maxY: Math.max(acc.maxY, point.y),
    }),
    {
      minX: Number.POSITIVE_INFINITY,
      minY: Number.POSITIVE_INFINITY,
      maxX: Number.NEGATIVE_INFINITY,
      maxY: Number.NEGATIVE_INFINITY,
    },
  );

  const viewWidth = 340;
  const viewHeight = 180;
  const padding = 16;
  const sourceWidth = Math.max(1, bounds.maxX - bounds.minX);
  const sourceHeight = Math.max(1, bounds.maxY - bounds.minY);
  const scale = Math.min(
    (viewWidth - padding * 2) / sourceWidth,
    (viewHeight - padding * 2) / sourceHeight,
  );
  const offsetX = (viewWidth - sourceWidth * scale) / 2;
  const offsetY = (viewHeight - sourceHeight * scale) / 2;

  const toViewX = (x) => ((x - bounds.minX) * scale + offsetX).toFixed(2);
  const toViewY = (y) => ((y - bounds.minY) * scale + offsetY).toFixed(2);

  const elements = segments
    .map((segment) => {
      if (segment.type === "polyline") {
        const points = segment.points
          .map((point) => `${toViewX(point.x)},${toViewY(point.y)}`)
          .join(" ");

        return `<polyline fill='none' stroke='${segment.color}' stroke-opacity='${Math.max(0.18, Math.min(1, segment.opacity))}' stroke-width='${Math.max(1, segment.size * Math.max(scale * 0.25, 0.5)).toFixed(2)}' stroke-linecap='round' stroke-linejoin='round' points='${points}' />`;
      }

      return `<rect x='${toViewX(segment.x)}' y='${toViewY(segment.y)}' width='${(segment.width * scale).toFixed(2)}' height='${(segment.height * scale).toFixed(2)}' fill='none' stroke='${segment.color}' stroke-opacity='${Math.max(0.16, Math.min(1, segment.opacity))}' stroke-width='${Math.max(1, segment.size * Math.max(scale * 0.2, 0.45)).toFixed(2)}' rx='6' ry='6' />`;
    })
    .join("");

  const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${viewWidth} ${viewHeight}'><rect width='100%' height='100%' fill='transparent' />${elements}</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
};
