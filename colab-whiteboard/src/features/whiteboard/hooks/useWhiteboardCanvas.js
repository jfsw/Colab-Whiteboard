import { useCallback, useEffect, useRef, useState } from "react";
import {
  createInsetRoundedRectPath,
  createWhiteboardClipPath,
} from "../utils/createWhiteboardClipPath";

export const useWhiteboardCanvas = () => {
  const canvasRef = useRef(null);
  const containerRef = useRef(null);
  const toolbarRef = useRef(null);
  const popupRef = useRef(null);
  const contextRef = useRef(null);

  const [isDrawing, setIsDrawing] = useState(false);
  const [pathString, setPathString] = useState("");
  const [brushColor, setBrushColor] = useState("#000000");
  const [brushSize, setBrushSize] = useState(2);
  const [activeTool, setActiveTool] = useState("select");
  const [popupRevealProgress, setPopupRevealProgress] = useState(0);
  const popupRevealProgressRef = useRef(0);
  const [aiChatbotOpen, setAiChatbotOpen] = useState(false);
  const [aiChatbotRevealProgress, setAiChatbotRevealProgress] = useState(0);
  const aiChatbotRevealProgressRef = useRef(0);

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

  useEffect(() => {
    popupRevealProgressRef.current = popupRevealProgress;
  }, [popupRevealProgress]);

  useEffect(() => {
    aiChatbotRevealProgressRef.current = aiChatbotRevealProgress;
  }, [aiChatbotRevealProgress]);

  useEffect(() => {
    const target = showPopup && !aiChatbotOpen ? 1 : 0;
    const startValue = popupRevealProgressRef.current;

    if (Math.abs(target - startValue) < 0.001) {
      setPopupRevealProgress(target);
      return;
    }

    let frameId;
    let startTime;
    const durationMs = 200;

    const step = (timestamp) => {
      if (!startTime) {
        startTime = timestamp;
      }

      const elapsed = timestamp - startTime;
      const linearProgress = Math.min(elapsed / durationMs, 1);
      const easedProgress = 1 - Math.pow(1 - linearProgress, 3);
      const nextValue = startValue + (target - startValue) * easedProgress;

      setPopupRevealProgress(nextValue);

      if (linearProgress < 1) {
        frameId = window.requestAnimationFrame(step);
      }
    };

    frameId = window.requestAnimationFrame(step);

    return () => {
      window.cancelAnimationFrame(frameId);
    };
  }, [showPopup, aiChatbotOpen]);

  useEffect(() => {
    const target = aiChatbotOpen ? 1 : 0;
    const startValue = aiChatbotRevealProgressRef.current;

    if (Math.abs(target - startValue) < 0.001) {
      setAiChatbotRevealProgress(target);
      return;
    }

    let frameId;
    let startTime;
    const durationMs = 240;

    const step = (timestamp) => {
      if (!startTime) {
        startTime = timestamp;
      }

      const elapsed = timestamp - startTime;
      const linearProgress = Math.min(elapsed / durationMs, 1);
      const easedProgress = 1 - Math.pow(1 - linearProgress, 3);
      const nextValue = startValue + (target - startValue) * easedProgress;

      setAiChatbotRevealProgress(nextValue);

      if (linearProgress < 1) {
        frameId = window.requestAnimationFrame(step);
      }
    };

    frameId = window.requestAnimationFrame(step);

    return () => {
      window.cancelAnimationFrame(frameId);
    };
  }, [aiChatbotOpen]);

  const setupCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    const toolbar = toolbarRef.current;
    const popup = popupRef.current;

    if (!canvas || !container) return;

    const rect = container.getBoundingClientRect();
    const toolbarRect = toolbar ? toolbar.getBoundingClientRect() : null;
    const popupRect = popup ? popup.getBoundingClientRect() : null;

    canvas.width = rect.width;
    canvas.height = rect.height;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    const popupHeight = (popupRect?.height ?? 0) * popupRevealProgress;
    const toolbarWidth = toolbarRect?.width ?? 0;
    const path = aiChatbotOpen
      ? createInsetRoundedRectPath({
          width: rect.width,
          height: rect.height,
          leftInset: toolbarWidth + 12,
        })
      : createWhiteboardClipPath({
          width: rect.width,
          height: rect.height,
          toolbarWidth,
          toolbarHeight: (toolbarRect?.height ?? 0) + popupHeight,
        });

    const clipPath = new Path2D(path);
    ctx.reset();
    ctx.clip(clipPath);

    contextRef.current = ctx;
    setPathString(path);
  }, [popupRevealProgress, aiChatbotOpen]);

  useEffect(() => {
    const ctx = contextRef.current;
    if (!ctx) return;

    ctx.strokeStyle = brushColor;
    ctx.lineWidth = brushSize;
  }, [brushColor, brushSize]);

  useEffect(() => {
    setupCanvas();

    window.addEventListener("resize", setupCanvas);

    return () => {
      window.removeEventListener("resize", setupCanvas);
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
    popupRef,
    pathString,
    brushColor,
    brushSize,
    activeTool,
    showPopup,
    aiChatbotOpen,
    aiChatbotRevealProgress,
    setBrushColor,
    setBrushSize,
    setActiveTool,
    setAiChatbotOpen,
    startDrawing,
    draw,
    stopDrawing,
  };
};
