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

  const renderScene = useCallback(() => {
    renderWhiteboardScene({
      canvas: canvasRef.current,
      ctx: contextRef.current,
      clipPath: clipPathRef.current,
      viewport: viewportRef.current,
      documentState: documentRef.current,
      selectionIds: selectionRef.current,
      draft: draftRef.current,
      marquee: marqueeRef.current,
      eraserPreview: eraserRef.current,
    });
  }, []);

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
    viewportRef.current = {
      x: canvas.width / 2 - (canvas.width / 2) / 1,
      y: canvas.height / 2 - (canvas.height / 2) / 1,
      scale: 1,
    };
    setZoomLevel(1);
    scheduleRender();
  }, [scheduleRender]);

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

    // Draw immediately after geometric updates to avoid one-frame flashes.
    renderScene();
  }, [panelPhase, panelShellMode, renderScene, visualPanelMode]);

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
  });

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
