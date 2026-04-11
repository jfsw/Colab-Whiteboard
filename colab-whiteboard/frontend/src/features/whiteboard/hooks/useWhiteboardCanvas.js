import { useCallback, useEffect, useRef, useState } from "react";
import {
  createInsetRoundedRectPath,
  createWhiteboardClipPath,
} from "../../../shared/geometry/createBorderClipPath.js";
import { useCommandHistory } from "./useCommandHistory";
import {
  addEntity,
  cloneDocumentState,
  createEmptyDocumentState,
  resizeEntity,
  translateEntities,
} from "../model/documentState";
import {
  appendBrushPoint,
  appendHighlighterPoint,
  createBrushDraft,
  createFileEntity,
  createHighlighterDraft,
  createLineDraft,
  createMarqueeDraft,
  createShapeDraft,
  createStickyEntity,
  createTextEntity,
  finalizeBrushEntity,
  finalizeHighlighterEntity,
  finalizeLineEntity,
  finalizeShapeEntity,
  getEntityBounds,
  hitSelectionTarget,
  normalizeRect,
  resolveMarqueeSelection,
  updateLineDraft,
  updateMarqueeDraft,
  updateShapeDraft,
} from "../tools";

const MIN_ZOOM = 0.2;
const MAX_ZOOM = 4;
const ZOOM_STEP_IN = 1.1;
const ZOOM_STEP_OUT = 0.9;

const RESIZE_HANDLE_SCREEN_SIZE = 10;

const clamp = (value, min, max) => Math.min(Math.max(value, min), max);
const clampSize = (value) => Math.max(value, 8);

const isEditableTarget = (target) => {
  if (!target) {
    return false;
  }

  const tagName = target.tagName?.toLowerCase();
  if (tagName === "input" || tagName === "textarea" || tagName === "select") {
    return true;
  }

  return Boolean(target.isContentEditable);
};

const getResizeHandleRect = (bounds, scale) => {
  const size = RESIZE_HANDLE_SCREEN_SIZE / scale;
  return {
    x: bounds.x + bounds.width - size / 2,
    y: bounds.y + bounds.height - size / 2,
    width: size,
    height: size,
  };
};

const pointInRect = (point, rect) =>
  point.x >= rect.x &&
  point.x <= rect.x + rect.width &&
  point.y >= rect.y &&
  point.y <= rect.y + rect.height;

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
  const dotSize = Math.max(1 / viewport.scale, 0.8);
  const majorDotSize = dotSize * 1.6;

  for (let x = startX; x <= right + spacing; x += spacing) {
    for (let y = startY; y <= bottom + spacing; y += spacing) {
      const gridX = Math.round(x / spacing);
      const gridY = Math.round(y / spacing);
      const isMajor = gridX % majorEvery === 0 && gridY % majorEvery === 0;
      const size = isMajor ? majorDotSize : dotSize;

      ctx.fillStyle = isMajor ? "#c6c6c6" : "#dfdfdf";
      ctx.fillRect(x - size / 2, y - size / 2, size, size);
    }
  }
};

// Owns whiteboard document, viewport, and interaction loop. Rendering is RAF-driven for smoothness.
export const useWhiteboardCanvas = ({
  visualPanelMode = "closed",
  panelShellMode = "closed",
  panelPhase = "idle",
} = {}) => {
  const canvasRef = useRef(null);
  const containerRef = useRef(null);
  const toolbarRef = useRef(null);
  const auxPanelRef = useRef(null);
  const contextRef = useRef(null);
  const clipPathRef = useRef(null);
  const renderRafRef = useRef(null);

  const documentRef = useRef(createEmptyDocumentState());
  const viewportRef = useRef({ x: 0, y: 0, scale: 1 });
  const draftRef = useRef(null);
  const marqueeRef = useRef(null);
  const selectionRef = useRef([]);
  const panRef = useRef(null);
  const moveSelectionRef = useRef(null);
  const resizeRef = useRef(null);

  const [pathString, setPathString] = useState("");
  const [brushColor, setBrushColor] = useState("#000000");
  const [brushSize, setBrushSize] = useState(2);
  const [activeTool, setActiveTool] = useState("select");
  const [aiChatbotOpen, setAiChatbotOpen] = useState(false);
  const [isPanning, setIsPanning] = useState(false);
  const [isMovingSelection, setIsMovingSelection] = useState(false);
  const [isResizingSelection, setIsResizingSelection] = useState(false);
  const [selectedEntityIds, setSelectedEntityIds] = useState([]);
  const [zoomLevel, setZoomLevel] = useState(1);
  const [toolOptions, setToolOptions] = useState({
    highlighterOpacity: 45,
    shapeType: "rectangle",
    shapeStrokeWidth: 2,
    lineStyle: "solid",
    lineArrow: "none",
    lineWidth: 2,
    textSize: 18,
    textWeight: "regular",
    textAlign: "left",
    stickyColor: "#ffd966",
    stickySize: "M",
    fileAction: "Image",
  });

  const history = useCommandHistory();

  const promptForEntityText = useCallback((entity, isNew = false) => {
    if (entity.kind !== "text" && entity.kind !== "sticky") {
      return entity;
    }

    const title =
      entity.kind === "text"
        ? isNew
          ? "Enter text"
          : "Edit text"
        : isNew
          ? "Enter sticky note text"
          : "Edit sticky note text";

    const nextText = window.prompt(title, entity.text || "");
    if (nextText === null) {
      return entity;
    }

    return {
      ...entity,
      text: nextText,
    };
  }, []);

  const popupTools = [
    "brush",
    "highlighter",
    "shape",
    "line",
    "text",
    "sticky",
    "file",
  ];
  const showPopup = popupTools.includes(activeTool);

  const updateToolOption = useCallback((key, value) => {
    setToolOptions((current) => ({
      ...current,
      [key]: value,
    }));
  }, []);

  const getMousePos = useCallback((event) => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return { x: 0, y: 0 };
    }

    const rect = canvas.getBoundingClientRect();
    return {
      x: event.clientX - rect.left,
      y: event.clientY - rect.top,
    };
  }, []);

  const toWorldPoint = useCallback(
    (screenPoint) => ({
      x: (screenPoint.x - viewportRef.current.x) / viewportRef.current.scale,
      y: (screenPoint.y - viewportRef.current.y) / viewportRef.current.scale,
    }),
    [],
  );

  const renderEntity = useCallback((ctx, entity, isSelected, canResize) => {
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
        const handle = getResizeHandleRect(bounds, viewportRef.current.scale);
        ctx.fillStyle = "#ffffff";
        ctx.strokeStyle = "#3f3f3f";
        ctx.lineWidth = 1.2;
        ctx.fillRect(handle.x, handle.y, handle.width, handle.height);
        ctx.strokeRect(handle.x, handle.y, handle.width, handle.height);
      }
    }
  }, []);

  const renderScene = useCallback(() => {
    const canvas = canvasRef.current;
    const ctx = contextRef.current;
    if (!canvas || !ctx) {
      return;
    }

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    ctx.save();
    if (clipPathRef.current) {
      ctx.clip(clipPathRef.current);
    }

    ctx.translate(viewportRef.current.x, viewportRef.current.y);
    ctx.scale(viewportRef.current.scale, viewportRef.current.scale);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    drawDotGrid(ctx, canvas, viewportRef.current);

    documentRef.current.order.forEach((entityId) => {
      const entity = documentRef.current.entitiesById[entityId];
      if (!entity) {
        return;
      }

      renderEntity(
        ctx,
        entity,
        selectionRef.current.includes(entityId),
        selectionRef.current.length === 1 &&
          selectionRef.current[0] === entityId,
      );
    });

    if (draftRef.current) {
      ctx.globalAlpha = 0.85;
      renderEntity(ctx, draftRef.current, false, false);
      ctx.globalAlpha = 1;
    }

    if (marqueeRef.current) {
      const rect = normalizeRect(
        marqueeRef.current.start,
        marqueeRef.current.end,
      );
      ctx.fillStyle = "rgba(80, 80, 80, 0.08)";
      ctx.strokeStyle = "rgba(80, 80, 80, 0.8)";
      ctx.setLineDash([6, 5]);
      ctx.fillRect(rect.x, rect.y, rect.width, rect.height);
      ctx.strokeRect(rect.x, rect.y, rect.width, rect.height);
      ctx.setLineDash([]);
    }

    ctx.restore();
  }, [renderEntity]);

  const scheduleRender = useCallback(() => {
    if (renderRafRef.current) {
      window.cancelAnimationFrame(renderRafRef.current);
      renderRafRef.current = null;
    }

    renderScene();
  }, [renderScene]);

  const commitDocument = useCallback(
    (
      nextDocument,
      beforeSnapshot = cloneDocumentState(documentRef.current),
    ) => {
      const afterSnapshot = cloneDocumentState(nextDocument);
      documentRef.current = afterSnapshot;
      history.push({
        before: beforeSnapshot,
        after: afterSnapshot,
      });
      scheduleRender();
    },
    [history, scheduleRender],
  );

  const undo = useCallback(() => {
    const entry = history.popUndo();
    if (!entry) {
      return;
    }

    documentRef.current = cloneDocumentState(entry.before);
    selectionRef.current = [];
    setSelectedEntityIds([]);
    scheduleRender();
  }, [history, scheduleRender]);

  const redo = useCallback(() => {
    const entry = history.popRedo();
    if (!entry) {
      return;
    }

    documentRef.current = cloneDocumentState(entry.after);
    selectionRef.current = [];
    setSelectedEntityIds([]);
    scheduleRender();
  }, [history, scheduleRender]);

  const zoomToScreenPoint = useCallback(
    (screenPoint, zoomFactor) => {
      const currentScale = viewportRef.current.scale;
      const nextScale = clamp(currentScale * zoomFactor, MIN_ZOOM, MAX_ZOOM);
      if (nextScale === currentScale) {
        return;
      }

      // Preserve world point under cursor when zooming to avoid jumpy UX.
      const worldX = (screenPoint.x - viewportRef.current.x) / currentScale;
      const worldY = (screenPoint.y - viewportRef.current.y) / currentScale;

      viewportRef.current = {
        x: screenPoint.x - worldX * nextScale,
        y: screenPoint.y - worldY * nextScale,
        scale: nextScale,
      };

      setZoomLevel(nextScale);
      scheduleRender();
    },
    [scheduleRender],
  );

  const handleWheel = useCallback(
    (event) => {
      event.preventDefault();
      const screenPoint = getMousePos(event);
      const factor = event.deltaY < 0 ? ZOOM_STEP_IN : ZOOM_STEP_OUT;
      zoomToScreenPoint(screenPoint, factor);
    },
    [getMousePos, zoomToScreenPoint],
  );

  const setupCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    const toolbar = toolbarRef.current;
    const auxPanel = auxPanelRef.current;

    if (!canvas || !container) {
      return;
    }

    const rect = container.getBoundingClientRect();
    const toolbarRect = toolbar ? toolbar.getBoundingClientRect() : null;
    const auxPanelRect = auxPanel ? auxPanel.getBoundingClientRect() : null;

    canvas.width = rect.width;
    canvas.height = rect.height;

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      return;
    }

    const isPopupVisible = visualPanelMode === "popup";
    const isChatbotVisible = visualPanelMode === "chatbot";
    const isChatbotClosing =
      isChatbotVisible &&
      panelShellMode === "closed" &&
      panelPhase === "resizing";

    const auxPanelHeight = auxPanelRect?.height ?? 0;
    const panelFollowHeight =
      isPopupVisible || isChatbotClosing ? auxPanelHeight : 0;
    const toolbarWidth = toolbarRect?.width ?? 0;

    const path =
      isChatbotVisible && !isChatbotClosing
        ? createInsetRoundedRectPath({
            width: rect.width,
            height: rect.height,
            leftInset: toolbarWidth + 12,
          })
        : createWhiteboardClipPath({
            width: rect.width,
            height: rect.height,
            toolbarWidth,
            toolbarHeight: (toolbarRect?.height ?? 0) + panelFollowHeight,
          });

    clipPathRef.current = new Path2D(path);
    contextRef.current = ctx;
    setPathString(path);

    // Draw immediately after geometric updates to avoid one-frame flashes.
    renderScene();
  }, [panelPhase, panelShellMode, renderScene, visualPanelMode]);

  useEffect(() => {
    setupCanvas();

    const observedNodes = [
      containerRef.current,
      toolbarRef.current,
      auxPanelRef.current,
    ].filter(Boolean);

    const resizeObserver = new ResizeObserver(() => {
      setupCanvas();
    });

    observedNodes.forEach((node) => resizeObserver.observe(node));
    window.addEventListener("resize", setupCanvas);

    return () => {
      resizeObserver.disconnect();
      window.removeEventListener("resize", setupCanvas);
      if (renderRafRef.current) {
        window.cancelAnimationFrame(renderRafRef.current);
      }
    };
  }, [setupCanvas]);

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (isEditableTarget(event.target)) {
        return;
      }

      const key = event.key.toLowerCase();
      const mod = event.ctrlKey || event.metaKey;

      if (mod && key === "z" && !event.shiftKey) {
        event.preventDefault();
        undo();
        return;
      }

      if (mod && ((key === "z" && event.shiftKey) || key === "y")) {
        event.preventDefault();
        redo();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [redo, undo]);

  useEffect(() => {
    scheduleRender();
  }, [activeTool, toolOptions, scheduleRender]);

  const clearDraftInteraction = () => {
    draftRef.current = null;
    marqueeRef.current = null;
    moveSelectionRef.current = null;
    panRef.current = null;
    resizeRef.current = null;
    setIsPanning(false);
    setIsMovingSelection(false);
    setIsResizingSelection(false);
  };

  const startDrawing = useCallback(
    (event) => {
      const screenPoint = getMousePos(event);
      const worldPoint = toWorldPoint(screenPoint);

      // Middle mouse pans regardless of active tool.
      if (event.button === 1) {
        event.preventDefault();
        setIsPanning(true);
        panRef.current = {
          startScreen: screenPoint,
          startViewport: { ...viewportRef.current },
        };
        return;
      }

      if (event.button !== 0) {
        return;
      }

      if (activeTool === "select") {
        if (selectionRef.current.length === 1) {
          const selectedId = selectionRef.current[0];
          const selectedEntity = documentRef.current.entitiesById[selectedId];
          if (selectedEntity) {
            const bounds = getEntityBounds(selectedEntity);
            const handleRect = getResizeHandleRect(
              bounds,
              viewportRef.current.scale,
            );
            if (pointInRect(worldPoint, handleRect)) {
              setIsResizingSelection(true);
              resizeRef.current = {
                entityId: selectedId,
                startPoint: worldPoint,
                startBounds: bounds,
                beforeDocument: cloneDocumentState(documentRef.current),
              };
              return;
            }
          }
        }

        const hitId = hitSelectionTarget(documentRef.current, worldPoint);

        if (hitId) {
          if (!selectionRef.current.includes(hitId)) {
            selectionRef.current = [hitId];
            setSelectedEntityIds([hitId]);
          }

          setIsMovingSelection(true);
          moveSelectionRef.current = {
            ids: [...selectionRef.current],
            lastPoint: worldPoint,
            totalDx: 0,
            totalDy: 0,
            beforeDocument: cloneDocumentState(documentRef.current),
          };
        } else {
          selectionRef.current = [];
          setSelectedEntityIds([]);
          marqueeRef.current = createMarqueeDraft(worldPoint);
        }

        scheduleRender();
        return;
      }

      if (activeTool === "brush") {
        draftRef.current = createBrushDraft({
          point: worldPoint,
          color: brushColor,
          size: brushSize,
        });
      } else if (activeTool === "highlighter") {
        draftRef.current = createHighlighterDraft({
          point: worldPoint,
          color: brushColor,
          size: brushSize,
          opacity: toolOptions.highlighterOpacity / 100,
        });
      } else if (activeTool === "line") {
        draftRef.current = createLineDraft({
          point: worldPoint,
          color: brushColor,
          size: toolOptions.lineWidth,
          style: toolOptions.lineStyle,
          arrow: toolOptions.lineArrow,
        });
      } else if (activeTool === "shape") {
        draftRef.current = createShapeDraft({
          point: worldPoint,
          color: brushColor,
          size: toolOptions.shapeStrokeWidth,
          shapeType: toolOptions.shapeType,
        });
      } else if (activeTool === "text") {
        draftRef.current = {
          ...createTextEntity({
            point: worldPoint,
            color: brushColor,
            size: toolOptions.textSize,
            weight: toolOptions.textWeight,
            align: toolOptions.textAlign,
          }),
          kind: "text",
        };
      } else if (activeTool === "sticky") {
        draftRef.current = createStickyEntity({
          point: worldPoint,
          color: toolOptions.stickyColor,
          size: toolOptions.stickySize,
        });
      } else if (activeTool === "file") {
        draftRef.current = createFileEntity({
          point: worldPoint,
          action: toolOptions.fileAction,
        });
      }

      scheduleRender();
    },
    [
      activeTool,
      brushColor,
      brushSize,
      getMousePos,
      scheduleRender,
      toWorldPoint,
      toolOptions,
    ],
  );

  const draw = useCallback(
    (event) => {
      const screenPoint = getMousePos(event);
      const worldPoint = toWorldPoint(screenPoint);

      if (panRef.current) {
        const deltaX = screenPoint.x - panRef.current.startScreen.x;
        const deltaY = screenPoint.y - panRef.current.startScreen.y;

        viewportRef.current = {
          ...viewportRef.current,
          x: panRef.current.startViewport.x + deltaX,
          y: panRef.current.startViewport.y + deltaY,
        };
        scheduleRender();
        return;
      }

      if (resizeRef.current) {
        const dx = worldPoint.x - resizeRef.current.startPoint.x;
        const dy = worldPoint.y - resizeRef.current.startPoint.y;
        const nextBounds = {
          x: resizeRef.current.startBounds.x,
          y: resizeRef.current.startBounds.y,
          width: clampSize(resizeRef.current.startBounds.width + dx),
          height: clampSize(resizeRef.current.startBounds.height + dy),
        };

        documentRef.current = resizeEntity(
          documentRef.current,
          resizeRef.current.entityId,
          nextBounds,
        );

        scheduleRender();
        return;
      }

      if (moveSelectionRef.current) {
        const dx = worldPoint.x - moveSelectionRef.current.lastPoint.x;
        const dy = worldPoint.y - moveSelectionRef.current.lastPoint.y;

        moveSelectionRef.current.lastPoint = worldPoint;
        moveSelectionRef.current.totalDx += dx;
        moveSelectionRef.current.totalDy += dy;

        documentRef.current = translateEntities(
          documentRef.current,
          moveSelectionRef.current.ids,
          dx,
          dy,
        );

        scheduleRender();
        return;
      }

      if (marqueeRef.current) {
        marqueeRef.current = updateMarqueeDraft(marqueeRef.current, worldPoint);
        scheduleRender();
        return;
      }

      if (!draftRef.current) {
        return;
      }

      if (draftRef.current.kind === "stroke") {
        draftRef.current =
          draftRef.current.mode === "highlighter"
            ? appendHighlighterPoint(draftRef.current, worldPoint)
            : appendBrushPoint(draftRef.current, worldPoint);
      } else if (draftRef.current.kind === "line") {
        draftRef.current = updateLineDraft(draftRef.current, worldPoint);
      } else if (draftRef.current.kind === "shape") {
        draftRef.current = updateShapeDraft(draftRef.current, worldPoint);
      } else if (
        draftRef.current.kind === "sticky" ||
        draftRef.current.kind === "file"
      ) {
        const rect = normalizeRect(
          { x: draftRef.current.x, y: draftRef.current.y },
          worldPoint,
        );
        draftRef.current = {
          ...draftRef.current,
          x: rect.x,
          y: rect.y,
          width: clampSize(rect.width),
          height: clampSize(rect.height),
        };
      } else if (draftRef.current.kind === "text") {
        draftRef.current = {
          ...draftRef.current,
          x: worldPoint.x,
          y: worldPoint.y + (draftRef.current.size || 18),
        };
      }

      scheduleRender();
    },
    [getMousePos, scheduleRender, toWorldPoint],
  );

  const stopDrawing = useCallback(() => {
    if (panRef.current) {
      panRef.current = null;
      setIsPanning(false);
      return;
    }

    if (resizeRef.current) {
      const { beforeDocument } = resizeRef.current;
      const changed =
        JSON.stringify(beforeDocument) !== JSON.stringify(documentRef.current);
      if (changed) {
        commitDocument(documentRef.current, beforeDocument);
      }
      resizeRef.current = null;
      setIsResizingSelection(false);
      scheduleRender();
      return;
    }

    if (moveSelectionRef.current) {
      const { totalDx, totalDy, beforeDocument } = moveSelectionRef.current;
      if (totalDx || totalDy) {
        commitDocument(documentRef.current, beforeDocument);
      }

      moveSelectionRef.current = null;
      setIsMovingSelection(false);
      scheduleRender();
      return;
    }

    if (marqueeRef.current) {
      const ids = resolveMarqueeSelection(
        documentRef.current,
        marqueeRef.current,
      );
      selectionRef.current = ids;
      setSelectedEntityIds(ids);
      marqueeRef.current = null;
      scheduleRender();
      return;
    }

    if (!draftRef.current) {
      return;
    }

    let committedEntity = null;

    if (draftRef.current.kind === "stroke") {
      committedEntity =
        draftRef.current.mode === "highlighter"
          ? finalizeHighlighterEntity(draftRef.current)
          : finalizeBrushEntity(draftRef.current);
    } else if (draftRef.current.kind === "line") {
      committedEntity = finalizeLineEntity(draftRef.current);
    } else if (draftRef.current.kind === "shape") {
      committedEntity = finalizeShapeEntity(draftRef.current);
    } else if (
      draftRef.current.kind === "text" ||
      draftRef.current.kind === "sticky" ||
      draftRef.current.kind === "file"
    ) {
      committedEntity =
        draftRef.current.kind === "text" || draftRef.current.kind === "sticky"
          ? promptForEntityText(draftRef.current, true)
          : draftRef.current;
    }

    if (committedEntity) {
      const nextDocument = addEntity(documentRef.current, committedEntity);
      commitDocument(nextDocument);
    }

    draftRef.current = null;
    scheduleRender();
  }, [commitDocument, promptForEntityText, scheduleRender]);

  const handleCanvasDoubleClick = useCallback(
    (event) => {
      const worldPoint = toWorldPoint(getMousePos(event));
      const hitId = hitSelectionTarget(documentRef.current, worldPoint);
      if (!hitId) {
        return;
      }

      const entity = documentRef.current.entitiesById[hitId];
      if (!entity || (entity.kind !== "text" && entity.kind !== "sticky")) {
        return;
      }

      const beforeSnapshot = cloneDocumentState(documentRef.current);
      const updatedEntity = promptForEntityText(entity, false);
      if (updatedEntity.text === entity.text) {
        return;
      }

      const nextDocument = cloneDocumentState(documentRef.current);
      nextDocument.entitiesById[hitId] = updatedEntity;
      selectionRef.current = [hitId];
      setSelectedEntityIds([hitId]);
      commitDocument(nextDocument, beforeSnapshot);
    },
    [commitDocument, getMousePos, promptForEntityText, toWorldPoint],
  );

  return {
    canvasRef,
    containerRef,
    toolbarRef,
    auxPanelRef,
    pathString,
    isPanning,
    isMovingSelection,
    isResizingSelection,
    brushColor,
    brushSize,
    activeTool,
    selectedEntityIds,
    showPopup,
    aiChatbotOpen,
    toolOptions,
    canUndo: history.canUndo,
    canRedo: history.canRedo,
    zoomLevel,
    setBrushColor,
    setBrushSize,
    setActiveTool,
    setAiChatbotOpen,
    updateToolOption,
    startDrawing,
    draw,
    stopDrawing,
    handleCanvasDoubleClick,
    handleWheel,
    undo,
    redo,
    clearDraftInteraction,
  };
};
