import React, { useState, useRef, useEffect } from "react";
import { Trash, Save, StepBack } from "lucide-react";
import "../styles/Whiteboard.css";

const Whiteboard = () => {
  const canvasRef = useRef(null);
  const containerRef = useRef(null);

  const [isDrawing, setIsDrawing] = useState(false);
  const [context, setContext] = useState(null);
  const [pathString, setPathString] = useState("");

  // 🔥 Setup canvas + clipping
  const setupCanvas = () => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const rect = container.getBoundingClientRect();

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

    const path = `
  M ${offset + borderRadius} ${offset}
  L ${rect.width - offset - borderRadius} ${offset}
  A ${borderRadius} ${borderRadius} 0 0 1 ${rect.width - offset} ${offset + borderRadius}

  L ${rect.width - offset} ${rect.height - offset - borderRadius}
  A ${borderRadius} ${borderRadius} 0 0 1 ${rect.width - offset - borderRadius} ${rect.height - offset}

  L ${rect.width * 0.3 + borderRadius} ${rect.height - offset}
  A ${borderRadius} ${borderRadius} 0 0 1 ${rect.width * 0.3} ${rect.height - offset - borderRadius}

  L ${rect.width * 0.3} ${rect.height * 0.95 + borderRadius}
  A ${borderRadius} ${borderRadius} 0 0 0 ${rect.width * 0.3 - borderRadius} ${rect.height * 0.95}

  L ${offset + borderRadius} ${rect.height * 0.95}
  A ${borderRadius} ${borderRadius} 0 0 1 ${offset} ${rect.height * 0.95 - borderRadius}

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
    const { x, y } = getMousePos(e);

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

  const clearCanvas = () => {
    if (!context) return;

    const canvas = canvasRef.current;
    context.clearRect(0, 0, canvas.width, canvas.height);

    // 🔥 Reapply clipping after clearing
    const clipPath = new Path2D(pathString);
    context.clip(clipPath);
  };

  const saveBoard = () => {
    console.log("Saving board...");
  };

  return (
    <div className="whiteboard-container">
      <div ref={containerRef} className="whiteboard-inner-container">
        {/* SVG BORDER */}
        <svg className="whiteboard-border">
          <path d={pathString} stroke="black" strokeWidth="5" fill="none" />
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
      <div className="whiteboard-toolbar">
        <button onClick={clearCanvas} className="toolbar-btn">
          <Trash size={24} />
        </button>
        <button onClick={saveBoard} className="toolbar-btn">
          <Save size={24} />
        </button>
        <button className="toolbar-btn">
          <StepBack size={24} />
        </button>
      </div>
    </div>
  );
};

export default Whiteboard;
