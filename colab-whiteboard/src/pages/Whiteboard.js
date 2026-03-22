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
  const [selectedShape, setSelectedShape] = useState("rectangle");

  // New state for object-based drawing
  const [drawingObjects, setDrawingObjects] = useState([]);
  const [currentPath, setCurrentPath] = useState([]);
  const [toolStart, setToolStart] = useState(null);
  const [previewObject, setPreviewObject] = useState(null);
  const [selectedObject, setSelectedObject] = useState(null);
  const [isDragging, setIsDragging] = useState(false);
  const [draggedObject, setDraggedObject] = useState(null);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const [isDragSelecting, setIsDragSelecting] = useState(false);
  const [dragSelectStart, setDragSelectStart] = useState({ x: 0, y: 0 });
  const [dragSelectEnd, setDragSelectEnd] = useState({ x: 0, y: 0 });
  const [selectedObjects, setSelectedObjects] = useState(new Set());

  const [lineColor, setLineColor] = useState("#000000");
  const [lineSize, setLineSize] = useState(2);
  const [lineStyle, setLineStyle] = useState("straight");

  const [textFontFamily, setTextFontFamily] = useState("Arial");
  const [textFontSize, setTextFontSize] = useState(16);
  const [textColor, setTextColor] = useState("#000000");
  const [textContent, setTextContent] = useState("Sample text");

  const [stickyColor, setStickyColor] = useState("#ffeb3b");
  const [stickyText, setStickyText] = useState("Sticky note...");

  const [fileItems, setFileItems] = useState([]);
  const [fileInputKey, setFileInputKey] = useState(Date.now());

  const [undoStack, setUndoStack] = useState([]);
  const [redoStack, setRedoStack] = useState([]);
  const [dragStartPositions, setDragStartPositions] = useState({});

  const pushUndoState = (objects) => {
    const snapshot = JSON.parse(JSON.stringify(objects));
    setUndoStack((prev) => [...prev, snapshot]);
    setRedoStack([]);
  };

  const setDrawingObjectsHistory = (update) => {
    setDrawingObjects((prev) => {
      const next = typeof update === "function" ? update(prev) : update;
      pushUndoState(prev);
      return next;
    });
  };

  const showPopup = [
    "brush",
    "highlighter",
    "shape",
    "line",
    "text",
    "sticky",
    "file",
  ].includes(activeTool);

  const handleToolClick = (tool) => {
    setActiveTool(tool);
  };

  const handleUndo = () => {
    if (undoStack.length === 0) return;
    const last = undoStack[undoStack.length - 1];
    setUndoStack((prev) => prev.slice(0, -1));
    setRedoStack((prev) => [...prev, drawingObjects]);
    setDrawingObjects(last);
    setSelectedObjects(new Set());
    setSelectedObject(null);
    renderCanvas();
  };

  const handleRedo = () => {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setRedoStack((prev) => prev.slice(0, -1));
    setUndoStack((prev) => [...prev, drawingObjects]);
    setDrawingObjects(next);
    setSelectedObjects(new Set());
    setSelectedObject(null);
    renderCanvas();
  };

  // Re-render when objects change
  useEffect(() => {
    renderCanvas();
  }, [drawingObjects, selectedObjects, pathString]);

  // Re-render when context is set up
  useEffect(() => {
    if (context) {
      renderCanvas();
    }
  }, [context]);

  // Helper function to get object bounds
  const getObjectBounds = (obj) => {
    if (obj.type === "path" && obj.points.length > 0) {
      let minX = obj.points[0].x;
      let maxX = obj.points[0].x;
      let minY = obj.points[0].y;
      let maxY = obj.points[0].y;

      obj.points.forEach((point) => {
        minX = Math.min(minX, point.x);
        maxX = Math.max(maxX, point.x);
        minY = Math.min(minY, point.y);
        maxY = Math.max(maxY, point.y);
      });

      // Add padding for easier selection
      const padding = 5;
      return {
        minX: minX - padding,
        maxX: maxX + padding,
        minY: minY - padding,
        maxY: maxY + padding,
      };
    }

    if (obj.type === "shape") {
      const x1 = Math.min(obj.start.x, obj.end.x);
      const x2 = Math.max(obj.start.x, obj.end.x);
      const y1 = Math.min(obj.start.y, obj.end.y);
      const y2 = Math.max(obj.start.y, obj.end.y);
      const padding = 5;
      return {
        minX: x1 - padding,
        maxX: x2 + padding,
        minY: y1 - padding,
        maxY: y2 + padding,
      };
    }

    if (obj.type === "line" || obj.type === "arrow") {
      const x1 = Math.min(obj.start.x, obj.end.x);
      const x2 = Math.max(obj.start.x, obj.end.x);
      const y1 = Math.min(obj.start.y, obj.end.y);
      const y2 = Math.max(obj.start.y, obj.end.y);
      const padding = obj.size + 5;
      return {
        minX: x1 - padding,
        maxX: x2 + padding,
        minY: y1 - padding,
        maxY: y2 + padding,
      };
    }

    if (obj.type === "text" || obj.type === "sticky") {
      const x1 = obj.x;
      const y1 = obj.y - obj.fontSize;
      const x2 = obj.x + obj.width;
      const y2 = obj.y + obj.height;
      const padding = 5;
      return {
        minX: x1 - padding,
        maxX: x2 + padding,
        minY: y1 - padding,
        maxY: y2 + padding,
      };
    }

    return { minX: 0, maxX: 0, minY: 0, maxY: 0 };
  };

  // Render all drawing objects on canvas
  const renderCanvas = () => {
    if (!context) return;

    // Clear canvas but preserve clipping
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    context.clearRect(0, 0, rect.width, rect.height);

    // Reapply clipping
    const clipPath = new Path2D(pathString);
    context.save();
    context.clip(clipPath);

    const drawObject = (obj, isPreview = false) => {
      if (obj.type === "path") {
        context.save();
        context.strokeStyle = obj.color;
        context.globalAlpha = obj.opacity || 1;
        context.lineWidth = obj.size;
        context.lineCap = "round";
        context.lineJoin = "round";

        context.beginPath();
        obj.points.forEach((point, i) => {
          if (i === 0) {
            context.moveTo(point.x, point.y);
          } else {
            context.lineTo(point.x, point.y);
          }
        });
        context.stroke();
        context.restore();
      } else if (obj.type === "shape") {
        context.save();
        context.strokeStyle = obj.color;
        context.fillStyle = "transparent";
        context.lineWidth = 2;

        const x = Math.min(obj.start.x, obj.end.x);
        const y = Math.min(obj.start.y, obj.end.y);
        const w = Math.abs(obj.end.x - obj.start.x);
        const h = Math.abs(obj.end.y - obj.start.y);

        if (obj.shape === "rectangle") {
          context.strokeRect(x, y, w, h);
        } else if (obj.shape === "circle") {
          const r = Math.max(w, h) / 2;
          context.beginPath();
          context.arc(obj.start.x, obj.start.y, r, 0, 2 * Math.PI);
          context.stroke();
        } else if (obj.shape === "triangle") {
          context.beginPath();
          context.moveTo(obj.start.x, obj.end.y);
          context.lineTo((obj.start.x + obj.end.x) / 2, obj.start.y);
          context.lineTo(obj.end.x, obj.end.y);
          context.closePath();
          context.stroke();
        }

        context.restore();
      } else if (obj.type === "line" || obj.type === "arrow") {
        context.save();
        context.strokeStyle = obj.color;
        context.lineWidth = obj.size;
        context.lineCap = "round";
        context.setLineDash(obj.style === "dashed" ? [6, 4] : []);

        context.beginPath();
        context.moveTo(obj.start.x, obj.start.y);
        context.lineTo(obj.end.x, obj.end.y);
        context.stroke();

        if (obj.style === "arrow" || obj.type === "arrow") {
          const dx = obj.end.x - obj.start.x;
          const dy = obj.end.y - obj.start.y;
          const len = Math.sqrt(dx * dx + dy * dy);
          if (len > 0) {
            const ux = dx / len;
            const uy = dy / len;
            const arrowSize = 10;
            context.beginPath();
            context.moveTo(obj.end.x, obj.end.y);
            context.lineTo(
              obj.end.x - ux * arrowSize - uy * (arrowSize / 2),
              obj.end.y - uy * arrowSize + ux * (arrowSize / 2),
            );
            context.lineTo(
              obj.end.x - ux * arrowSize + uy * (arrowSize / 2),
              obj.end.y - uy * arrowSize - ux * (arrowSize / 2),
            );
            context.closePath();
            context.fillStyle = obj.color;
            context.fill();
          }
        }

        context.restore();
      } else if (obj.type === "text") {
        context.save();
        context.fillStyle = obj.color;
        context.font = `${obj.fontSize}px ${obj.fontFamily}`;
        context.fillText(obj.content, obj.x, obj.y);
        context.restore();
      } else if (obj.type === "sticky") {
        context.save();
        context.fillStyle = obj.color;
        context.fillRect(obj.x, obj.y, obj.width, obj.height);
        context.fillStyle = "#333";
        context.font = "14px Arial";
        context.fillText(obj.text, obj.x + 8, obj.y + 20);
        context.restore();
      }
    };

    drawingObjects.forEach((obj) => drawObject(obj));

    if (previewObject) {
      context.setLineDash([5, 3]);
      drawObject(previewObject, true);
      context.setLineDash([]);
    }

    // Draw selection highlights for any object type
    selectedObjects.forEach((index) => {
      const obj = drawingObjects[index];
      if (!obj) return;

      const bounds = getObjectBounds(obj);
      context.strokeStyle = "#007bff";
      context.lineWidth = 2;
      context.setLineDash([5, 5]);
      context.strokeRect(
        bounds.minX,
        bounds.minY,
        bounds.maxX - bounds.minX,
        bounds.maxY - bounds.minY,
      );
    });

    // Draw drag selection rectangle
    if (isDragSelecting) {
      const startX = Math.min(dragSelectStart.x, dragSelectEnd.x);
      const startY = Math.min(dragSelectStart.y, dragSelectEnd.y);
      const width = Math.abs(dragSelectEnd.x - dragSelectStart.x);
      const height = Math.abs(dragSelectEnd.y - dragSelectStart.y);

      context.strokeStyle = "#007bff";
      context.lineWidth = 1;
      context.setLineDash([]);
      context.strokeRect(startX, startY, width, height);

      context.fillStyle = "rgba(0, 123, 255, 0.1)";
      context.fillRect(startX, startY, width, height);
    }

    context.setLineDash([]);
    context.restore();
  };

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

    // Render all existing objects after canvas setup
    renderCanvas();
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

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === "Delete" || e.key === "Backspace") {
        if (selectedObjects.size > 0) {
          setDrawingObjectsHistory((prev) =>
            prev.filter((_, i) => !selectedObjects.has(i)),
          );
          setSelectedObjects(new Set());
          setSelectedObject(null);
        }
      }
      if (e.ctrlKey && !e.shiftKey && e.key.toLowerCase() === "z") {
        e.preventDefault();
        handleUndo();
      }
      if (
        (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === "z") ||
        (e.ctrlKey && e.key.toLowerCase() === "y")
      ) {
        e.preventDefault();
        handleRedo();
      }
      if (e.key === "Escape") {
        setSelectedObjects(new Set());
        setSelectedObject(null);
        setDraggedObject(null);
        renderCanvas();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [selectedObjects]);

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

    if (activeTool === "select") {
      // Check if clicking on an object or within a selected object's bounding box
      let clickedObject = -1;
      let clickedOnSelection = false;

      for (const index of selectedObjects) {
        const obj = drawingObjects[index];
        if (obj) {
          const bounds = getObjectBounds(obj);
          if (
            x >= bounds.minX &&
            x <= bounds.maxX &&
            y >= bounds.minY &&
            y <= bounds.maxY
          ) {
            clickedOnSelection = true;
            clickedObject = index;
            break;
          }
        }
      }

      if (!clickedOnSelection) {
        clickedObject = drawingObjects.findIndex((obj) => {
          const bounds = getObjectBounds(obj);
          return (
            x >= bounds.minX &&
            x <= bounds.maxX &&
            y >= bounds.minY &&
            y <= bounds.maxY
          );
        });
      }

      if (clickedObject !== -1) {
        pushUndoState([...drawingObjects]);

        const isSelected = selectedObjects.has(clickedObject);
        if (!e.shiftKey && !clickedOnSelection) {
          setSelectedObjects(new Set([clickedObject]));
        } else if (e.shiftKey) {
          const newSelection = new Set(selectedObjects);
          if (isSelected) {
            newSelection.delete(clickedObject);
          } else {
            newSelection.add(clickedObject);
          }
          setSelectedObjects(newSelection);
        }

        const savePositions = {};
        (e.shiftKey
          ? Array.from(selectedObjects).concat(clickedObject)
          : [clickedObject]
        ).forEach((index) => {
          const obj = drawingObjects[index];
          if (obj) {
            savePositions[index] = JSON.parse(JSON.stringify(obj));
          }
        });
        setDragStartPositions(savePositions);

        setSelectedObject(clickedObject);
        setDraggedObject(clickedObject);
        setIsDragging(true);
        setDragOffset({ x, y });
      } else {
        setIsDragSelecting(true);
        setDragSelectStart({ x, y });
        setDragSelectEnd({ x, y });
        if (!e.shiftKey) {
          setSelectedObjects(new Set());
          setSelectedObject(null);
        }
      }
      renderCanvas();
      return;
    }

    if (activeTool === "brush" || activeTool === "highlighter") {
      setCurrentPath([{ x, y }]);
      setIsDrawing(true);
      return;
    }

    if (activeTool === "shape") {
      setToolStart({ x, y });
      setIsDrawing(true);
      setPreviewObject({
        type: "shape",
        shape: selectedShape,
        start: { x, y },
        end: { x, y },
        color: brushColor,
      });
      return;
    }

    if (activeTool === "line") {
      setToolStart({ x, y });
      setIsDrawing(true);
      setPreviewObject({
        type: "line",
        start: { x, y },
        end: { x, y },
        color: lineColor,
        size: lineSize,
        style: lineStyle,
      });
      return;
    }

    if (activeTool === "text") {
      setToolStart({ x, y });
      setIsDrawing(true);
      setPreviewObject({
        type: "text",
        x,
        y,
        color: textColor,
        fontFamily: textFontFamily,
        fontSize: textFontSize,
        content: textContent,
      });
      return;
    }

    if (activeTool === "sticky") {
      setToolStart({ x, y });
      setIsDrawing(true);
      setPreviewObject({
        type: "sticky",
        x,
        y,
        color: stickyColor,
        text: stickyText,
      });
      return;
    }

    if (activeTool === "file") {
      setToolStart({ x, y });
      setIsDrawing(true);
      return;
    }
  };

  const draw = (e) => {
    if (!context) return;

    const { x, y } = getMousePos(e);

    if (isDragging && selectedObjects.size > 0 && draggedObject !== null) {
      const deltaX = x - dragOffset.x;
      const deltaY = y - dragOffset.y;

      const newObjects = drawingObjects.map((obj, index) => {
        if (!selectedObjects.has(index)) return obj;

        const startObj = dragStartPositions[index] || obj;

        if (startObj.type === "path") {
          return {
            ...obj,
            points: startObj.points.map((point) => ({
              x: point.x + deltaX,
              y: point.y + deltaY,
            })),
          };
        }

        if (
          startObj.type === "shape" ||
          startObj.type === "line" ||
          startObj.type === "arrow"
        ) {
          return {
            ...obj,
            start: {
              x: startObj.start.x + deltaX,
              y: startObj.start.y + deltaY,
            },
            end: { x: startObj.end.x + deltaX, y: startObj.end.y + deltaY },
          };
        }

        if (startObj.type === "text" || startObj.type === "sticky") {
          return {
            ...obj,
            x: startObj.x + deltaX,
            y: startObj.y + deltaY,
          };
        }

        return obj;
      });

      setDrawingObjects(newObjects);
      renderCanvas();
      return;
    }

    if (isDragSelecting) {
      setDragSelectEnd({ x, y });

      const startX = Math.min(dragSelectStart.x, x);
      const endX = Math.max(dragSelectStart.x, x);
      const startY = Math.min(dragSelectStart.y, y);
      const endY = Math.max(dragSelectStart.y, y);

      const newSelection = new Set();
      drawingObjects.forEach((obj, index) => {
        const bounds = getObjectBounds(obj);
        if (
          bounds.minX >= startX &&
          bounds.maxX <= endX &&
          bounds.minY >= startY &&
          bounds.maxY <= endY
        ) {
          newSelection.add(index);
        }
      });

      setSelectedObjects(newSelection);
      renderCanvas();
      return;
    }

    if (!isDrawing || activeTool === "select") return;

    if (activeTool === "brush" || activeTool === "highlighter") {
      setCurrentPath((prev) => [...prev, { x, y }]);

      context.save();
      const clipPath = new Path2D(pathString);
      context.clip(clipPath);

      context.strokeStyle = brushColor;
      context.globalAlpha = activeTool === "highlighter" ? 0.35 : 1;
      context.lineWidth = brushSize;
      context.lineCap = "round";
      context.lineJoin = "round";

      context.beginPath();
      [...currentPath, { x, y }].forEach((point, i) => {
        if (i === 0) {
          context.moveTo(point.x, point.y);
        } else {
          context.lineTo(point.x, point.y);
        }
      });
      context.stroke();
      context.restore();
      return;
    }

    if (activeTool === "shape" && toolStart) {
      setPreviewObject((prev) => ({
        ...prev,
        end: { x, y },
      }));
      renderCanvas();
      return;
    }

    if (activeTool === "line" && toolStart) {
      setPreviewObject((prev) => ({
        ...prev,
        end: { x, y },
      }));
      renderCanvas();
      return;
    }

    if (activeTool === "text") {
      setPreviewObject((prev) => ({
        ...prev,
        x,
        y,
      }));
      renderCanvas();
      return;
    }

    if (activeTool === "sticky") {
      setPreviewObject((prev) => ({
        ...prev,
        x,
        y,
      }));
      renderCanvas();
      return;
    }

    if (activeTool === "file") {
      // File tool has no drawing behavior while dragging
      return;
    }
  };

  const stopDrawing = () => {
    if (isDragging) {
      setIsDragging(false);
      setDraggedObject(null);
      setDragStartPositions({});
      setSelectedObject(null);
      return;
    }

    if (isDragSelecting) {
      setIsDragSelecting(false);
      return;
    }

    if (!isDrawing) return;

    if (activeTool === "brush" || activeTool === "highlighter") {
      if (currentPath.length > 1) {
        const newObject = {
          type: "path",
          points: [...currentPath],
          color: activeTool === "highlighter" ? brushColor : brushColor,
          size: brushSize,
          tool: activeTool,
          opacity: activeTool === "highlighter" ? 0.35 : 1,
        };
        setDrawingObjectsHistory((prev) => [...prev, newObject]);
      }
    } else if (previewObject) {
      let objectToAdd = null;

      if (previewObject.type === "shape") {
        objectToAdd = { ...previewObject };
      } else if (previewObject.type === "line") {
        objectToAdd = { ...previewObject };
      } else if (previewObject.type === "text") {
        objectToAdd = {
          type: "text",
          x: previewObject.x,
          y: previewObject.y,
          color: textColor,
          fontFamily: textFontFamily,
          fontSize: textFontSize,
          content: textContent,
          width: textContent.length * (textFontSize * 0.6),
          height: textFontSize * 1.2,
        };
      } else if (previewObject.type === "sticky") {
        objectToAdd = {
          type: "sticky",
          x: previewObject.x,
          y: previewObject.y,
          color: stickyColor,
          text: stickyText,
          width: 120,
          height: 90,
        };
      }

      if (objectToAdd) {
        setDrawingObjectsHistory((prev) => [...prev, objectToAdd]);
      }

      setPreviewObject(null);
      setToolStart(null);
    }

    setCurrentPath([]);
    setIsDrawing(false);
    renderCanvas();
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
          className={`whiteboard-canvas ${activeTool === "select" ? "select-mode" : ""}`}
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
          <button className="toolbar-btn" title="Undo" onClick={handleUndo}>
            <Undo size={24} />
          </button>
          <button className="toolbar-btn" title="Redo" onClick={handleRedo}>
            <Redo size={24} />
          </button>
        </div>
        <div className={`popup-buttons ${showPopup ? "open" : ""}`}>
          {activeTool === "brush" || activeTool === "highlighter" ? (
            <div className="popup-controls">
              <label className="popup-color">
                <input
                  type="color"
                  value={brushColor}
                  onChange={(e) => setBrushColor(e.target.value)}
                  aria-label={`${activeTool} color`}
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
                  aria-label={`${activeTool} size`}
                />
              </div>
            </div>
          ) : activeTool === "shape" ? (
            <div className="popup-controls">
              <div className="shape-selector">
                <button
                  className={`shape-btn ${selectedShape === "rectangle" ? "active" : ""}`}
                  onClick={() => setSelectedShape("rectangle")}
                  title="Rectangle"
                >
                  <Square size={20} />
                </button>
                <button
                  className={`shape-btn ${selectedShape === "circle" ? "active" : ""}`}
                  onClick={() => setSelectedShape("circle")}
                  title="Circle"
                >
                  <div className="circle-icon"></div>
                </button>
                <button
                  className={`shape-btn ${selectedShape === "triangle" ? "active" : ""}`}
                  onClick={() => setSelectedShape("triangle")}
                  title="Triangle"
                >
                  <div className="triangle-icon"></div>
                </button>
              </div>
              <label className="popup-color">
                <input
                  type="color"
                  value={brushColor}
                  onChange={(e) => setBrushColor(e.target.value)}
                  aria-label="Shape color"
                />
              </label>
            </div>
          ) : activeTool === "line" ? (
            <div className="popup-controls">
              <label className="popup-color">
                <input
                  type="color"
                  value={lineColor}
                  onChange={(e) => setLineColor(e.target.value)}
                  aria-label="Line color"
                />
              </label>
              <div className="popup-slider">
                <Slider
                  size="small"
                  min={1}
                  max={20}
                  step={1}
                  value={lineSize}
                  onChange={(e, value) => setLineSize(value)}
                  valueLabelDisplay="auto"
                  aria-label="Line size"
                />
              </div>
              <div className="line-style-selector">
                <button
                  className={`style-btn ${lineStyle === "straight" ? "active" : ""}`}
                  onClick={() => setLineStyle("straight")}
                >
                  Straight
                </button>
                <button
                  className={`style-btn ${lineStyle === "arrow" ? "active" : ""}`}
                  onClick={() => setLineStyle("arrow")}
                >
                  Arrow
                </button>
                <button
                  className={`style-btn ${lineStyle === "dashed" ? "active" : ""}`}
                  onClick={() => setLineStyle("dashed")}
                >
                  Dashed
                </button>
              </div>
            </div>
          ) : activeTool === "text" ? (
            <div className="popup-controls">
              <div className="text-controls">
                <select
                  className="font-selector"
                  value={textFontFamily}
                  onChange={(e) => setTextFontFamily(e.target.value)}
                >
                  <option value="Arial">Arial</option>
                  <option value="Times New Roman">Times</option>
                  <option value="Courier New">Courier</option>
                  <option value="Georgia">Georgia</option>
                </select>
                <div className="popup-slider">
                  <Slider
                    size="small"
                    min={12}
                    max={48}
                    step={2}
                    value={textFontSize}
                    onChange={(e, value) => setTextFontSize(value)}
                    valueLabelDisplay="auto"
                    aria-label="Font size"
                  />
                </div>
              </div>
              <label className="popup-color">
                <input
                  type="color"
                  value={textColor}
                  onChange={(e) => setTextColor(e.target.value)}
                  aria-label="Text color"
                />
              </label>
              <input
                className="text-input"
                value={textContent}
                onChange={(e) => setTextContent(e.target.value)}
                placeholder="Text content"
              />
            </div>
          ) : activeTool === "sticky" ? (
            <div className="popup-controls">
              <label className="popup-color">
                <input
                  type="color"
                  value={stickyColor}
                  onChange={(e) => setStickyColor(e.target.value)}
                  aria-label="Sticky color"
                />
              </label>
              <input
                className="text-input"
                value={stickyText}
                onChange={(e) => setStickyText(e.target.value)}
                placeholder="Sticky note text"
              />
            </div>
          ) : activeTool === "file" ? (
            <div className="popup-controls">
              <button
                className="file-btn"
                onClick={() => {
                  const input = document.getElementById("file-upload-input");
                  if (input) input.click();
                }}
              >
                <FilePlusCorner size={18} />
                Upload file
              </button>
              <input
                id="file-upload-input"
                key={fileInputKey}
                type="file"
                style={{ display: "none" }}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    setFileItems((prev) => [
                      ...prev,
                      { name: file.name, type: file.type },
                    ]);
                    setFileInputKey(Date.now());
                  }
                }}
              />
              <div className="file-list">
                {fileItems.map((file, idx) => (
                  <span key={idx} className="file-item">
                    {file.name}
                  </span>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
};

export default Whiteboard;
