import React, { useState, useRef, useEffect } from "react";
import {
  MousePointer2,
  Highlighter,
  PencilLine,
  Square,
  MoveRight,
  ALargeSmall,
  StickyNote,
  FilePlusCorner,
  Undo,
  Redo,
} from "lucide-react";
import Slider from "@mui/material/Slider";
import "../styles/Whiteboard.css";

const Whiteboard = () => {
  const canvasRef = useRef(null);
  const containerRef = useRef(null);
  const toolbarRef = useRef(null);

  const [isDrawing, setIsDrawing] = useState(false);
  const [context, setContext] = useState(null);
  const [pathString, setPathString] = useState("");
  const [brushColor, setBrushColor] = useState("#000000");
  const [brushSize, setBrushSize] = useState(2);
  const [activeTool, setActiveTool] = useState("select");

  const showPopup = activeTool === "brush" || activeTool === "highlighter";

  const handleToolClick = (tool) => {
    setActiveTool(tool);
  };

  // Keep context style updated as users choose color/size
  useEffect(() => {
    if (!context) return;
    context.strokeStyle = brushColor;
    context.lineWidth = brushSize;
  }, [context, brushColor, brushSize]);

  // 🔥 Setup canvas + clipping
  const setupCanvas = () => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    const toolbar = toolbarRef.current;
    if (!canvas || !container) return;

    const rect = container.getBoundingClientRect();

    // Get toolbar dimensions if it exists
    let toolbarWidth = 0;
    let toolbarHeight = 0;
    if (toolbar) {
      const toolbarRect = toolbar.getBoundingClientRect();
      toolbarWidth = toolbarRect.width;
      toolbarHeight = toolbarRect.height;
    }

    canvas.width = rect.width;
    canvas.height = rect.height;

    const ctx = canvas.getContext("2d");

    ctx.strokeStyle = "#000";
    ctx.lineWidth = 2;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    const borderRadius = 20;
    const strokeWidth = 5;
    const offset = strokeWidth / 2;
    const toolbarGap = 5; // gap between toolbar and SVG border
    const toolbarMargin = 5 + toolbarGap; // margin around toolbar

    // Calculate toolbar exclusion area (bottom-left corner)
    const toolbarBottom = rect.height - toolbarHeight - toolbarMargin;
    const toolbarRight = toolbarWidth + toolbarMargin + offset;

    // Generate path that adapts to toolbar dimensions
    const path = `
      M ${offset + borderRadius} ${offset}
      L ${rect.width - offset - borderRadius} ${offset}
      A ${borderRadius} ${borderRadius} 0 0 1 ${rect.width - offset} ${offset + borderRadius}
      
      L ${rect.width - offset} ${rect.height - offset - borderRadius}
      A ${borderRadius} ${borderRadius} 0 0 1 ${rect.width - offset - borderRadius} ${rect.height - offset}
      
      L ${toolbarRight + borderRadius} ${rect.height - offset}
      A ${borderRadius} ${borderRadius} 0 0 1 ${toolbarRight} ${rect.height - offset - borderRadius}
      
      L ${toolbarRight} ${toolbarBottom + borderRadius}
      A ${borderRadius} ${borderRadius} 0 0 0 ${toolbarRight - borderRadius} ${toolbarBottom}
      
      L ${offset + borderRadius} ${toolbarBottom}
      A ${borderRadius} ${borderRadius} 0 0 1 ${offset} ${toolbarBottom - borderRadius}
      
      L ${offset} ${offset + borderRadius}
      A ${borderRadius} ${borderRadius} 0 0 1 ${offset + borderRadius} ${offset}
      
      Z
    `;

    // Apply clipping
    const clipPath = new Path2D(path);
    ctx.reset(); // clears previous clipping (important on resize)
    ctx.clip(clipPath);

    setContext(ctx);
    setPathString(path);
  };

  useEffect(() => {
    setupCanvas();

    window.addEventListener("resize", setupCanvas);

    // Watch for toolbar dimension changes
    const toolbar = toolbarRef.current;
    if (toolbar) {
      const observer = new ResizeObserver(() => {
        setupCanvas();
      });
      observer.observe(toolbar);
      return () => {
        observer.disconnect();
        window.removeEventListener("resize", setupCanvas);
      };
    }

    return () => window.removeEventListener("resize", setupCanvas);
  }, []);

  // 🖊 Drawing logic
  const getMousePos = (e) => {
    const rect = canvasRef.current.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
  };

  const startDrawing = (e) => {
    if (!context) return;
    if (activeTool === "select") {
      return;
    }

    const { x, y } = getMousePos(e);
    context.strokeStyle = brushColor;
    context.lineWidth = brushSize;

    context.beginPath();
    context.moveTo(x, y);
    setIsDrawing(true);
  };

  const draw = (e) => {
    if (!isDrawing || !context) return;
    const { x, y } = getMousePos(e);

    context.lineTo(x, y);
    context.stroke();
  };

  const stopDrawing = () => {
    if (!context) return;
    context.closePath();
    setIsDrawing(false);
  };

  return (
    <div className="whiteboard-container">
      <div ref={containerRef} className="whiteboard-inner-container">
        {/* SVG BORDER */}
        <svg className="whiteboard-border">
          <path d={pathString} stroke="black" strokeWidth="5" fill="white" />
        </svg>

        {/* CANVAS */}
        <canvas
          ref={canvasRef}
          className="whiteboard-canvas"
          onMouseDown={startDrawing}
          onMouseMove={draw}
          onMouseUp={stopDrawing}
          onMouseLeave={stopDrawing}
        />
      </div>

      {/* TOOLBAR */}
      <div
        ref={toolbarRef}
        className={`whiteboard-toolbar ${showPopup ? "open" : ""}`}
      >
        <div className="primary-buttons">
          <button
            onClick={() => handleToolClick("select")}
            className={`toolbar-btn ${activeTool === "select" ? "active" : ""}`}
            title="Select"
          >
            <MousePointer2 size={24} />
          </button>
          <button
            onClick={() => handleToolClick("highlighter")}
            className={`toolbar-btn ${activeTool === "highlighter" ? "active" : ""}`}
            title="Highlighter"
          >
            <Highlighter size={24} />
          </button>
          <button
            onClick={() => handleToolClick("brush")}
            className={`toolbar-btn ${activeTool === "brush" ? "active" : ""}`}
            title="Brush"
          >
            <PencilLine size={24} />
          </button>
          <button
            onClick={() => handleToolClick("shape")}
            className={`toolbar-btn ${activeTool === "shape" ? "active" : ""}`}
            title="Shapes"
          >
            <Square size={24} />
          </button>
          <button
            onClick={() => handleToolClick("line")}
            className={`toolbar-btn ${activeTool === "line" ? "active" : ""}`}
            title="Line"
          >
            <MoveRight size={24} />
          </button>
          <button
            onClick={() => handleToolClick("text")}
            className={`toolbar-btn ${activeTool === "text" ? "active" : ""}`}
            title="Text"
          >
            <ALargeSmall size={24} />
          </button>
          <button
            onClick={() => handleToolClick("sticky")}
            className={`toolbar-btn ${activeTool === "sticky" ? "active" : ""}`}
            title="Sticky note"
          >
            <StickyNote size={24} />
          </button>
          <button
            onClick={() => handleToolClick("file")}
            className={`toolbar-btn ${activeTool === "file" ? "active" : ""}`}
            title="File"
          >
            <FilePlusCorner size={24} />
          </button>
          <button className="toolbar-btn" title="Undo">
            <Undo size={24} />
          </button>
          <button className="toolbar-btn" title="Redo">
            <Redo size={24} />
          </button>
        </div>
        <div className={`popup-buttons ${showPopup ? "open" : ""}`}>
          <button className="popup-btn " title="Undo"></button>
          <button className="popup-btn" title="Redo"></button>
          <div className="popup-controls">
            <label className="popup-color">
              <input
                type="color"
                value={brushColor}
                onChange={(e) => setBrushColor(e.target.value)}
                aria-label="Brush color"
              />
            </label>
            <div className="popup-slider">
              <Slider
                size="small"
                min={1}
                max={20}
                step={1}
                value={brushSize}
                onChange={(e, value) => setBrushSize(value)}
                valueLabelDisplay="auto"
                aria-label="Brush size"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Whiteboard;
