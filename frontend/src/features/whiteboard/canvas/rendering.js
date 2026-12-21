import { getEntityBounds, normalizeRect } from "../tools";

// size of the resize handle in screen pixels, independent of zoom level
const RESIZE_HANDLE_SCREEN_SIZE = 10;

// calculates the rectangle for the resize handle based on entity bounds and zoom level
export const getResizeHandleRect = (bounds, scale) => {
  const size = RESIZE_HANDLE_SCREEN_SIZE / scale;
  return {
    x: bounds.x + bounds.width - size / 2,
    y: bounds.y + bounds.height - size / 2,
    width: size,
    height: size,
  };
};

// aplies line dash patterns for different line styles
const applyLineDash = (ctx, style) => {
  if (style === "dashed") {
    ctx.setLineDash([14, 10]);
    return;
  }

  if (style === "dotted") {
    ctx.setLineDash([2, 8]);
    return;
  }

  ctx.setLineDash([]);
};

// draws an arrow head at the end of a line segment based on the line's angle and size
const drawArrowHead = (ctx, from, to, size, color) => {
  const angle = Math.atan2(to.y - from.y, to.x - from.x);
  const wing = Math.max(size * 3.2, 10);

  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(to.x, to.y);
  ctx.lineTo(
    to.x - wing * Math.cos(angle - Math.PI / 7),
    to.y - wing * Math.sin(angle - Math.PI / 7),
  );
  ctx.lineTo(
    to.x - wing * Math.cos(angle + Math.PI / 7),
    to.y - wing * Math.sin(angle + Math.PI / 7),
  );
  ctx.closePath();
  ctx.fill();
  ctx.restore();
};

// draws shape entities (rectangle, ellipse, triangle, arrow) based on their properties
const drawShapeEntity = (ctx, entity) => {
  const bounds =
    typeof entity.width === "number"
      ? { x: entity.x, y: entity.y, width: entity.width, height: entity.height }
      : normalizeRect(entity.start, entity.end);

  const shapeType = entity.shapeType || "rectangle";
  ctx.strokeStyle = entity.color;
  ctx.lineWidth = entity.size;
  ctx.beginPath();

  if (shapeType === "ellipse") {
    ctx.ellipse(
      bounds.x + bounds.width / 2,
      bounds.y + bounds.height / 2,
      Math.abs(bounds.width / 2),
      Math.abs(bounds.height / 2),
      0,
      0,
      Math.PI * 2,
    );
    ctx.stroke();
    return;
  }

  if (shapeType === "triangle") {
    ctx.moveTo(bounds.x + bounds.width / 2, bounds.y);
    ctx.lineTo(bounds.x + bounds.width, bounds.y + bounds.height);
    ctx.lineTo(bounds.x, bounds.y + bounds.height);
    ctx.closePath();
    ctx.stroke();
    return;
  }

  if (shapeType === "arrow") {
    const start = { x: bounds.x, y: bounds.y + bounds.height / 2 };
    const end = { x: bounds.x + bounds.width, y: bounds.y + bounds.height / 2 };
    ctx.moveTo(start.x, start.y);
    ctx.lineTo(end.x, end.y);
    ctx.stroke();
    drawArrowHead(ctx, start, end, entity.size, entity.color);
    return;
  }

  ctx.strokeRect(bounds.x, bounds.y, bounds.width, bounds.height);
};

// draws dot grid for clarity (need to make it adjustable later: dots or grid)
const drawDotGrid = (ctx, canvas, viewport) => {
  const spacingBase = 24;
  const majorEvery = 5;
  const left = -viewport.x / viewport.scale;
  const top = -viewport.y / viewport.scale;
  const right = (canvas.width - viewport.x) / viewport.scale;
  const bottom = (canvas.height - viewport.y) / viewport.scale;

  let spacing = spacingBase;
  const approxCols = (right - left) / spacing;
  const approxRows = (bottom - top) / spacing;

  if (approxCols * approxRows > 6500) {
    spacing = spacingBase * 2;
  }

  const startX = Math.floor(left / spacing) * spacing;
  const startY = Math.floor(top / spacing) * spacing;
  const dotSize = Math.max(1 / viewport.scale, 1); // dot size
  const majorDotSize = dotSize * 1.6;

  for (let x = startX; x <= right + spacing; x += spacing) {
    for (let y = startY; y <= bottom + spacing; y += spacing) {
      const gridX = Math.round(x / spacing);
      const gridY = Math.round(y / spacing);
      const isMajor = gridX % majorEvery === 0 && gridY % majorEvery === 0;
      const size = isMajor ? majorDotSize : dotSize;

      ctx.fillStyle = isMajor ? "#c6c6c6" : "#dfdfdf";
      // ctx.fillRect(x - size / 2, y - size / 2, size, size);
      ctx.beginPath();
      ctx.arc(x, y, size / 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
};

// main rendering function that clears the canvas, applies transformations, and renders all entities, draft, and marquee selection
const renderEntity = (ctx, entity, isSelected, canResize, scale) => {
  // switch for each tool type
  switch (entity.kind) {
    case "stroke": {
      if (entity.points.length < 2) {
        return;
      }

      ctx.globalAlpha = entity.opacity ?? 1;
      ctx.beginPath();
      ctx.strokeStyle = entity.color;
      ctx.lineWidth = entity.size;
      ctx.moveTo(entity.points[0].x, entity.points[0].y);

      for (let index = 1; index < entity.points.length; index += 1) {
        const point = entity.points[index];
        ctx.lineTo(point.x, point.y);
      }

      ctx.stroke();
      ctx.globalAlpha = 1;
      break;
    }

    case "line": {
      ctx.beginPath();
      ctx.strokeStyle = entity.color;
      ctx.lineWidth = entity.size;
      applyLineDash(ctx, entity.style);
      ctx.moveTo(entity.x1, entity.y1);
      ctx.lineTo(entity.x2, entity.y2);
      ctx.stroke();
      ctx.setLineDash([]);

      if (entity.arrow === "start" || entity.arrow === "both") {
        drawArrowHead(
          ctx,
          { x: entity.x2, y: entity.y2 },
          { x: entity.x1, y: entity.y1 },
          entity.size,
          entity.color,
        );
      }

      if (entity.arrow === "end" || entity.arrow === "both") {
        drawArrowHead(
          ctx,
          { x: entity.x1, y: entity.y1 },
          { x: entity.x2, y: entity.y2 },
          entity.size,
          entity.color,
        );
      }
      break;
    }

    case "shape":
    case "rect":
      drawShapeEntity(ctx, entity);
      break;

    case "sticky":
      ctx.fillStyle = entity.color;
      ctx.strokeStyle = "#b89a34";
      ctx.lineWidth = 2;
      ctx.fillRect(entity.x, entity.y, entity.width, entity.height);
      ctx.strokeRect(entity.x, entity.y, entity.width, entity.height);
      ctx.fillStyle = "#5f4b0a";
      ctx.font = "14px Inter, Segoe UI, sans-serif";
      ctx.fillText(entity.text, entity.x + 10, entity.y + 24);
      break;

    case "file":
      ctx.fillStyle = "#ececec";
      ctx.strokeStyle = "#9a9a9a";
      ctx.lineWidth = 2;
      ctx.fillRect(entity.x, entity.y, entity.width, entity.height);
      ctx.strokeRect(entity.x, entity.y, entity.width, entity.height);
      ctx.fillStyle = "#5f5f5f";
      ctx.font = "13px Inter, Segoe UI, sans-serif";
      ctx.fillText(entity.label, entity.x + 10, entity.y + 22);
      break;

    case "text": {
      const weight = entity.weight === "bold" ? "700" : "400";
      const style = entity.weight === "italic" ? "italic" : "normal";
      ctx.fillStyle = entity.color;
      ctx.font = `${style} ${weight} ${entity.size}px Inter, Segoe UI, sans-serif`;
      ctx.textAlign = entity.align || "left";
      ctx.fillText(entity.text, entity.x, entity.y);
      ctx.textAlign = "left";
      break;
    }

    default:
      break;
  }

  // if the entity is selected, draw selection outline and resize handle if applicable
  if (isSelected) {
    const bounds = getEntityBounds(entity);
    ctx.setLineDash([8, 6]);
    ctx.strokeStyle = "#3f3f3f";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(
      bounds.x - 4,
      bounds.y - 4,
      bounds.width + 8,
      bounds.height + 8,
    );
    ctx.setLineDash([]);

    if (canResize) {
      const handle = getResizeHandleRect(bounds, scale);
      ctx.fillStyle = "#ffffff";
      ctx.strokeStyle = "#3f3f3f";
      ctx.lineWidth = 1.2;
      ctx.fillRect(handle.x, handle.y, handle.width, handle.height);
      ctx.strokeRect(handle.x, handle.y, handle.width, handle.height);
    }
  }
};

// main rendering function that clears the canvas, applies transformations, and renders all entities, draft, and marquee selection
export const renderWhiteboardScene = ({
  canvas,
  ctx,
  clipPath,
  viewport,
  documentState,
  selectionIds,
  draft,
  marquee,
  eraserPreview,
  boardSize = { width: 1600, height: 900 },
  showGrid = true,
  backgroundColor,
}) => {
  if (!canvas || !ctx) {
    return;
  }

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = backgroundColor || "#111111";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.save();
  if (clipPath) {
    ctx.clip(clipPath);
  }

  ctx.translate(viewport.x, viewport.y);
  ctx.scale(viewport.scale, viewport.scale);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  ctx.fillStyle = backgroundColor || "#ffffff";
  ctx.fillRect(0, 0, boardSize.width, boardSize.height);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, boardSize.width, boardSize.height);
  ctx.clip();

  if (showGrid) {
    drawDotGrid(ctx, canvas, viewport);
  }

  documentState.order.forEach((entityId) => {
    const entity = documentState.entitiesById[entityId];
    if (!entity) {
      return;
    }

    renderEntity(
      ctx,
      entity,
      selectionIds.includes(entityId),
      selectionIds.length === 1 && selectionIds[0] === entityId,
      viewport.scale,
    );
  });

  if (draft) {
    ctx.globalAlpha = 0.85;
    renderEntity(ctx, draft, false, false, viewport.scale);
    ctx.globalAlpha = 1;
  }

  if (marquee) {
    const rect = normalizeRect(marquee.start, marquee.end);
    ctx.fillStyle = "rgba(80, 80, 80, 0.08)";
    ctx.strokeStyle = "rgba(80, 80, 80, 0.8)";
    ctx.setLineDash([6, 5]);
    ctx.fillRect(rect.x, rect.y, rect.width, rect.height);
    ctx.strokeRect(rect.x, rect.y, rect.width, rect.height);
    ctx.setLineDash([]);
  }

  if (eraserPreview?.point && Number.isFinite(eraserPreview.radius)) {
    ctx.save();
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.arc(
      eraserPreview.point.x,
      eraserPreview.point.y,
      eraserPreview.radius,
      0,
      Math.PI * 2,
    );
    ctx.fillStyle = "rgba(255, 92, 92, 0.14)";
    ctx.strokeStyle = "rgba(255, 92, 92, 0.95)";
    ctx.lineWidth = Math.max(1, 1.5 / viewport.scale);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(
      eraserPreview.point.x,
      eraserPreview.point.y,
      Math.max(1.5 / viewport.scale, 1),
      0,
      Math.PI * 2,
    );
    ctx.fillStyle = "rgba(255, 92, 92, 1)";
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();
  ctx.strokeStyle = "#64748b";
  ctx.lineWidth = Math.max(1.5 / viewport.scale, 1);
  ctx.strokeRect(0, 0, boardSize.width, boardSize.height);
  ctx.restore();
};
