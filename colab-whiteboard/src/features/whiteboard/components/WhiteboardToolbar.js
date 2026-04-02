import React from "react";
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

const WhiteboardToolbar = ({
  toolbarRef,
  popupRef,
  activeTool,
  showPopup,
  brushColor,
  brushSize,
  onToolClick,
  onBrushColorChange,
  onBrushSizeChange,
}) => {
  return (
    <div
      ref={toolbarRef}
      className={`whiteboard-toolbar ${showPopup ? "open" : ""}`}
    >
      <div className="primary-buttons">
        <button
          onClick={() => onToolClick("select")}
          className={`toolbar-btn ${activeTool === "select" ? "active" : ""}`}
          title="Select"
        >
          <MousePointer2 size={24} />
        </button>
        <button
          onClick={() => onToolClick("highlighter")}
          className={`toolbar-btn ${activeTool === "highlighter" ? "active" : ""}`}
          title="Highlighter"
        >
          <Highlighter size={24} />
        </button>
        <button
          onClick={() => onToolClick("brush")}
          className={`toolbar-btn ${activeTool === "brush" ? "active" : ""}`}
          title="Brush"
        >
          <PencilLine size={24} />
        </button>
        <button
          onClick={() => onToolClick("shape")}
          className={`toolbar-btn ${activeTool === "shape" ? "active" : ""}`}
          title="Shapes"
        >
          <Square size={24} />
        </button>
        <button
          onClick={() => onToolClick("line")}
          className={`toolbar-btn ${activeTool === "line" ? "active" : ""}`}
          title="Line"
        >
          <MoveRight size={24} />
        </button>
        <button
          onClick={() => onToolClick("text")}
          className={`toolbar-btn ${activeTool === "text" ? "active" : ""}`}
          title="Text"
        >
          <ALargeSmall size={24} />
        </button>
        <button
          onClick={() => onToolClick("sticky")}
          className={`toolbar-btn ${activeTool === "sticky" ? "active" : ""}`}
          title="Sticky note"
        >
          <StickyNote size={24} />
        </button>
        <button
          onClick={() => onToolClick("file")}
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
      <div
        ref={popupRef}
        className={`popup-buttons ${showPopup ? "open" : ""}`}
      >
        <button className="popup-btn " title="Undo"></button>
        <button className="popup-btn" title="Redo"></button>
        <div className="popup-controls">
          <label className="popup-color">
            <input
              type="color"
              value={brushColor}
              onChange={(event) => onBrushColorChange(event.target.value)}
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
              onChange={(_, value) => onBrushSizeChange(value)}
              valueLabelDisplay="auto"
              aria-label="Brush size"
            />
          </div>
        </div>
      </div>
    </div>
  );
};

export default WhiteboardToolbar;
