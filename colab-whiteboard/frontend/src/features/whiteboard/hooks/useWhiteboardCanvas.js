import { useCallback, useEffect, useRef, useState } from "react";
import {
  createInsetRoundedRectPath,
  createWhiteboardClipPath,
} from "../../../shared/geometry/createBorderClipPath.js";

// Owns canvas drawing state plus dynamic clipping path synced with toolbar motion.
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

  const [isDrawing, setIsDrawing] = useState(false);
  const [pathString, setPathString] = useState("");
  const [brushColor, setBrushColor] = useState("#000000");
  const [brushSize, setBrushSize] = useState(2);
  const [activeTool, setActiveTool] = useState("select");
  const [aiChatbotOpen, setAiChatbotOpen] = useState(false);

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

  // Rebuilds canvas dimensions and clipping path whenever layout/motion changes.
  const setupCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    const toolbar = toolbarRef.current;
    const auxPanel = auxPanelRef.current;

    if (!canvas || !container) return;

    const rect = container.getBoundingClientRect();
    const toolbarRect = toolbar ? toolbar.getBoundingClientRect() : null;
    const auxPanelRect = auxPanel ? auxPanel.getBoundingClientRect() : null;

    canvas.width = rect.width;
    canvas.height = rect.height;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    const isPopupVisible = visualPanelMode === "popup";
    const isChatbotVisible = visualPanelMode === "chatbot";
    const isChatbotClosing =
      isChatbotVisible &&
      panelShellMode === "closed" &&
      panelPhase === "resizing";

    // During popup mode (or chatbot close-resize), follow live panel height.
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

    const clipPath = new Path2D(path);
    ctx.reset();
    ctx.clip(clipPath);

    contextRef.current = ctx;
    setPathString(path);
  }, [panelPhase, panelShellMode, visualPanelMode]);

  useEffect(() => {
    const ctx = contextRef.current;
    if (!ctx) return;

    ctx.strokeStyle = brushColor;
    ctx.lineWidth = brushSize;
  }, [brushColor, brushSize]);

  // Watches container/toolbar/panel size changes to keep clip path in sync.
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

    const observer =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(() => {
            setupCanvas();
          })
        : null;

    if (observer && toolbarRef.current) {
      observer.observe(toolbarRef.current);
    }

    if (observer && auxPanelRef.current) {
      observer.observe(auxPanelRef.current);
    }

    return () => {
      resizeObserver.disconnect();
      window.removeEventListener("resize", setupCanvas);

      if (observer) {
        observer.disconnect();
      }
    };
  }, [setupCanvas]);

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

  // Starts a new freehand stroke at the pointer location.
  const startDrawing = useCallback(
    (event) => {
      const ctx = contextRef.current;
      if (!ctx || activeTool === "select") return;

      const { x, y } = getMousePos(event);
      ctx.strokeStyle = brushColor;
      ctx.lineWidth = brushSize;
      ctx.beginPath();
      ctx.moveTo(x, y);
      setIsDrawing(true);
    },
    [activeTool, brushColor, brushSize, getMousePos],
  );

  // Extends the active stroke while pointer moves.
  const draw = useCallback(
    (event) => {
      if (!isDrawing) return;

      const ctx = contextRef.current;
      if (!ctx) return;

      const { x, y } = getMousePos(event);
      ctx.lineTo(x, y);
      ctx.stroke();
    },
    [getMousePos, isDrawing],
  );

  // Closes the current path and ends draw mode.
  const stopDrawing = useCallback(() => {
    const ctx = contextRef.current;
    if (!ctx) return;

    ctx.closePath();
    setIsDrawing(false);
  }, []);

  return {
    canvasRef,
    containerRef,
    toolbarRef,
    auxPanelRef,
    pathString,
    brushColor,
    brushSize,
    activeTool,
    showPopup,
    aiChatbotOpen,
    setBrushColor,
    setBrushSize,
    setActiveTool,
    setAiChatbotOpen,
    startDrawing,
    draw,
    stopDrawing,
  };
};
