import { useCallback, useEffect, useRef, useState } from "react";
import {
  createInsetRoundedRectPath,
  createWhiteboardClipPath,
} from "../../../shared/geometry/createBorderClipPath.js";
import { useCommandHistory } from "./useCommandHistory";
import {
  cloneDocumentState,
  createEmptyDocumentState,
  removeEntities,
} from "../model/documentState";
import { renderWhiteboardScene } from "../canvas/rendering";
import { usePointerInteractions } from "./usePointerInteractions";

const MIN_ZOOM = 0.2;
const MAX_ZOOM = 4;
const ZOOM_STEP_IN = 1.1;
const ZOOM_STEP_OUT = 0.9;
const BOARD_EDGE_MARGIN = 512;

const clamp = (value, min, max) => Math.min(Math.max(value, min), max);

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

// Owns whiteboard document, viewport, and interaction loop. Rendering is RAF-driven for smoothness.
export const useWhiteboardCanvas = ({
  visualPanelMode = "closed",
  panelShellMode = "closed",
  panelPhase = "idle",
  boardSize = { width: 1600, height: 900 },
  onDocumentChange = () => {},
} = {}) => {
  const canvasRef = useRef(null);
  const containerRef = useRef(null);
  const toolbarRef = useRef(null);
  const headerRef = useRef(null);
  const minimapRef = useRef(null);
  const auxPanelRef = useRef(null);
  const contextRef = useRef(null);
  const clipPathRef = useRef(null);
  const renderRafRef = useRef(null);
  const cameraSnapshotRef = useRef(null);
  const canvasRectRef = useRef(null);

  // Mutable refs hold frequently changing canvas state without triggering React renders.
  const documentRef = useRef(createEmptyDocumentState());
  const viewportRef = useRef({ x: 0, y: 0, scale: 1 });
  const draftRef = useRef(null);
  const marqueeRef = useRef(null);
  const selectionRef = useRef([]);
  const panRef = useRef(null);
  const moveSelectionRef = useRef(null);
  const resizeRef = useRef(null);
  const eraserRef = useRef(null);

  const [pathString, setPathString] = useState("");
  const [brushColor, setBrushColor] = useState("#000000");
  const [brushSize, setBrushSize] = useState(2);
  const [activeTool, setActiveTool] = useState("select");
  const [aiChatbotOpen, setAiChatbotOpen] = useState(false);
  const [selectedEntityIds, setSelectedEntityIds] = useState([]);
  const [zoomLevel, setZoomLevel] = useState(1);
  const [documentStateVersion, setDocumentStateVersion] = useState(0);
  const [camera, setCamera] = useState({
    x: 0,
    y: 0,
    scale: 1,
    width: 0,
    height: 0,
  });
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
    eraserSize: 16,
  });

  const { canUndo, canRedo, push, popUndo, popRedo, reset } =
    useCommandHistory();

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
    "eraser",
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

    const rect = canvasRectRef.current || canvas.getBoundingClientRect();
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

  const clampViewport = useCallback(
    (viewport) => {
      const canvas = canvasRef.current;
      if (!canvas) {
        return viewport;
      }

      const boardWidth = boardSize.width * viewport.scale;
      const boardHeight = boardSize.height * viewport.scale;
      // Center boards smaller than the viewport, while retaining a small
      // Photoshop-style overscroll area for panning around them.
      const centeredX = (canvas.width - boardWidth) / 2;
      const centeredY = (canvas.height - boardHeight) / 2;
      const xMin =
        boardWidth < canvas.width
          ? centeredX - BOARD_EDGE_MARGIN
          : canvas.width - boardWidth - BOARD_EDGE_MARGIN;
      const xMax =
        boardWidth < canvas.width
          ? centeredX + BOARD_EDGE_MARGIN
          : BOARD_EDGE_MARGIN;
      const yMin =
        boardHeight < canvas.height
          ? centeredY - BOARD_EDGE_MARGIN
          : canvas.height - boardHeight - BOARD_EDGE_MARGIN;
      const yMax =
        boardHeight < canvas.height
          ? centeredY + BOARD_EDGE_MARGIN
          : BOARD_EDGE_MARGIN;

      return {
        ...viewport,
        x: clamp(viewport.x, xMin, xMax),
        y: clamp(viewport.y, yMin, yMax),
      };
    },
    [boardSize.height, boardSize.width],
  );

  const renderScene = useCallback(() => {
    renderWhiteboardScene({
      canvas: canvasRef.current,
      ctx: contextRef.current,
      clipPath: clipPathRef.current,
      viewport: viewportRef.current,
      boardSize,
      documentState: documentRef.current,
      selectionIds: selectionRef.current,
      draft: draftRef.current,
      marquee: marqueeRef.current,
      eraserPreview: eraserRef.current,
    });
  }, [boardSize.height, boardSize.width]);

  const exportPng = useCallback(
    ({ mode = "full", crop } = {}) => {
      const sourceCanvas = canvasRef.current;
      if (!sourceCanvas) {
        return null;
      }

      const fullWidth = boardSize.width;
      const fullHeight = boardSize.height;
      const exportBounds =
        mode === "crop" && crop
          ? {
              x: clamp(Number(crop.x) || 0, 0, fullWidth - 1),
              y: clamp(Number(crop.y) || 0, 0, fullHeight - 1),
              width: clamp(Number(crop.width) || fullWidth, 1, fullWidth),
              height: clamp(Number(crop.height) || fullHeight, 1, fullHeight),
            }
          : { x: 0, y: 0, width: fullWidth, height: fullHeight };
      exportBounds.width = Math.min(
        exportBounds.width,
        fullWidth - exportBounds.x,
      );
      exportBounds.height = Math.min(
        exportBounds.height,
        fullHeight - exportBounds.y,
      );

      const exportCanvas = document.createElement("canvas");
      exportCanvas.width = Math.round(exportBounds.width);
      exportCanvas.height = Math.round(exportBounds.height);
      const exportContext = exportCanvas.getContext("2d");
      if (!exportContext) {
        return null;
      }

      renderWhiteboardScene({
        canvas: exportCanvas,
        ctx: exportContext,
        viewport: {
          x: -exportBounds.x,
          y: -exportBounds.y,
          scale: 1,
        },
        boardSize: { width: fullWidth, height: fullHeight },
        documentState: documentRef.current,
        selectionIds: [],
        draft: null,
        marquee: null,
        eraserPreview: null,
        showGrid: false,
        backgroundColor: "#ffffff",
      });

      return exportCanvas.toDataURL("image/png");
    },
    [boardSize.height, boardSize.width],
  );

  const scheduleRender = useCallback(() => {
    if (renderRafRef.current !== null) {
      return;
    }

    renderRafRef.current = window.requestAnimationFrame(() => {
      renderRafRef.current = null;
      renderScene();
      const canvas = canvasRef.current;
      const nextCamera = {
        ...viewportRef.current,
        width: canvas?.width || 0,
        height: canvas?.height || 0,
      };
      const previousCamera = cameraSnapshotRef.current;
      const hasCameraChanged =
        !previousCamera ||
        previousCamera.x !== nextCamera.x ||
        previousCamera.y !== nextCamera.y ||
        previousCamera.scale !== nextCamera.scale ||
        previousCamera.width !== nextCamera.width ||
        previousCamera.height !== nextCamera.height;
      if (hasCameraChanged) {
        cameraSnapshotRef.current = nextCamera;
        setCamera(nextCamera);
      }
    });
  }, [renderScene]);

  const replaceDocumentState = useCallback(
    (nextDocumentState) => {
      documentRef.current = cloneDocumentState(nextDocumentState);
      selectionRef.current = [];
      draftRef.current = null;
      marqueeRef.current = null;
      panRef.current = null;
      moveSelectionRef.current = null;
      resizeRef.current = null;
      eraserRef.current = null;
      setSelectedEntityIds([]);
      reset();
      setDocumentStateVersion((current) => current + 1);
      scheduleRender();
    },
    [reset, scheduleRender],
  );

  const commitDocument = useCallback(
    (
      nextDocument,
      beforeSnapshot = cloneDocumentState(documentRef.current),
    ) => {
      // Store immutable before/after snapshots so undo/redo can restore exact states.
      const afterSnapshot = cloneDocumentState(nextDocument);
      documentRef.current = afterSnapshot;
      push({
        before: beforeSnapshot,
        after: afterSnapshot,
      });
      onDocumentChange(afterSnapshot);
      setDocumentStateVersion((current) => current + 1);
      scheduleRender();
    },
    [onDocumentChange, push, scheduleRender],
  );

  const undo = useCallback(() => {
    const entry = popUndo();
    if (!entry) {
      return;
    }

    documentRef.current = cloneDocumentState(entry.before);
    selectionRef.current = [];
    setSelectedEntityIds([]);
    onDocumentChange(documentRef.current);
    setDocumentStateVersion((current) => current + 1);
    scheduleRender();
  }, [onDocumentChange, popUndo, scheduleRender]);

  const redo = useCallback(() => {
    const entry = popRedo();
    if (!entry) {
      return;
    }

    documentRef.current = cloneDocumentState(entry.after);
    selectionRef.current = [];
    setSelectedEntityIds([]);
    onDocumentChange(documentRef.current);
    setDocumentStateVersion((current) => current + 1);
    scheduleRender();
  }, [onDocumentChange, popRedo, scheduleRender]);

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

      viewportRef.current = clampViewport({
        x: screenPoint.x - worldX * nextScale,
        y: screenPoint.y - worldY * nextScale,
        scale: nextScale,
      });

      setZoomLevel(nextScale);
      scheduleRender();
    },
    [clampViewport, scheduleRender],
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

  const zoomIn = useCallback(() => {
    const canvas = canvasRef.current;
    if (canvas) {
      zoomToScreenPoint(
        { x: canvas.width / 2, y: canvas.height / 2 },
        ZOOM_STEP_IN,
      );
    }
  }, [zoomToScreenPoint]);

  const zoomOut = useCallback(() => {
    const canvas = canvasRef.current;
    if (canvas) {
      zoomToScreenPoint(
        { x: canvas.width / 2, y: canvas.height / 2 },
        ZOOM_STEP_OUT,
      );
    }
  }, [zoomToScreenPoint]);

  const resetZoom = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }
    viewportRef.current = clampViewport({
      x: canvas.width / 2 - (boardSize.width * 1) / 2,
      y: canvas.height / 2 - (boardSize.height * 1) / 2,
      scale: 1,
    });
    setZoomLevel(1);
    scheduleRender();
  }, [boardSize.height, boardSize.width, clampViewport, scheduleRender]);

  const centerOnWorldPoint = useCallback(
    (worldPoint) => {
      const canvas = canvasRef.current;
      if (!canvas || !worldPoint) {
        return;
      }

      const { scale } = viewportRef.current;
      viewportRef.current = clampViewport({
        ...viewportRef.current,
        x: canvas.width / 2 - worldPoint.x * scale,
        y: canvas.height / 2 - worldPoint.y * scale,
      });
      scheduleRender();
    },
    [clampViewport, scheduleRender],
  );

  const setupCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    const toolbar = toolbarRef.current;
    const header = headerRef.current;
    const minimap = minimapRef.current;

    if (!canvas || !container) {
      return;
    }

    const rect = container.getBoundingClientRect();
    canvasRectRef.current = canvas.getBoundingClientRect();
    const toolbarRect = toolbar ? toolbar.getBoundingClientRect() : null;
    const headerRect = header ? header.getBoundingClientRect() : null;
    const minimapRect = minimap ? minimap.getBoundingClientRect() : null;

    canvas.width = rect.width;
    canvas.height = rect.height;

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      return;
    }

    const isChatbotVisible = visualPanelMode === "chatbot";
    const isChatbotClosing =
      isChatbotVisible &&
      panelShellMode === "closed" &&
      panelPhase === "resizing";

    const toolbarWidth = toolbarRect?.width ?? 0;

    // Recompute clip geometry whenever chrome layout changes to keep interactions aligned.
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
            toolbarHeight: toolbarRect?.height ?? 0,
            headerWidth: headerRect?.width ?? 0,
            headerHeight: headerRect?.height ?? 0,
            minimapWidth: minimapRect?.width ?? 0,
            minimapHeight: minimapRect?.height ?? 0,
          });

    clipPathRef.current = new Path2D(path);
    contextRef.current = ctx;
    setPathString(path);
    viewportRef.current = clampViewport(viewportRef.current);

    // Draw immediately after geometric updates to avoid one-frame flashes.
    renderScene();
  }, [clampViewport, panelPhase, panelShellMode, renderScene, visualPanelMode]);

  useEffect(() => {
    setupCanvas();

    const observedNodes = [
      containerRef.current,
      toolbarRef.current,
      headerRef.current,
      minimapRef.current,
    ].filter(Boolean);

    const resizeObserver = new ResizeObserver(() => {
      setupCanvas();
    });

    observedNodes.forEach((node) => resizeObserver.observe(node));
    window.addEventListener("resize", setupCanvas);

    return () => {
      resizeObserver.disconnect();
      window.removeEventListener("resize", setupCanvas);
      canvasRectRef.current = null;
      if (renderRafRef.current) {
        window.cancelAnimationFrame(renderRafRef.current);
        renderRafRef.current = null;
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
        return;
      }

      if (
        (key === "delete" || key === "backspace") &&
        selectionRef.current.length
      ) {
        event.preventDefault();
        const beforeSnapshot = cloneDocumentState(documentRef.current);
        const nextDocument = removeEntities(
          documentRef.current,
          selectionRef.current,
        );
        selectionRef.current = [];
        setSelectedEntityIds([]);

        commitDocument(nextDocument, beforeSnapshot);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [commitDocument, redo, undo]);

  useEffect(() => {
    scheduleRender();
  }, [activeTool, toolOptions, scheduleRender]);

  const {
    isPanning,
    isMovingSelection,
    isResizingSelection,
    clearDraftInteraction,
    startDrawing,
    draw,
    stopDrawing,
    handleCanvasDoubleClick,
  } = usePointerInteractions({
    activeTool,
    brushColor,
    brushSize,
    toolOptions,
    getMousePos,
    toWorldPoint,
    scheduleRender,
    commitDocument,
    promptForEntityText,
    setSelectedEntityIds,
    viewportRef,
    documentRef,
    draftRef,
    marqueeRef,
    selectionRef,
    panRef,
    moveSelectionRef,
    resizeRef,
    eraserRef,
    clampViewport,
  });

  useEffect(() => {
    if (!isPanning) {
      return undefined;
    }

    window.addEventListener("mousemove", draw);
    window.addEventListener("mouseup", stopDrawing);
    return () => {
      window.removeEventListener("mousemove", draw);
      window.removeEventListener("mouseup", stopDrawing);
    };
  }, [draw, isPanning, stopDrawing]);

  return {
    canvasRef,
    containerRef,
    toolbarRef,
    headerRef,
    minimapRef,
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
    canUndo,
    canRedo,
    zoomLevel,
    zoomIn,
    zoomOut,
    resetZoom,
    centerOnWorldPoint,
    exportPng,
    documentState: documentRef.current,
    documentStateVersion,
    camera,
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
    replaceDocumentState,
  };
};
