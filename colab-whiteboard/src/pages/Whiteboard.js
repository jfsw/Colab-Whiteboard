import React from "react";
import "../styles/Whiteboard.css";
import { useWhiteboardCanvas } from "../features/whiteboard/hooks/useWhiteboardCanvas";
import WhiteboardToolbar from "../features/whiteboard/components/WhiteboardToolbar";

const Whiteboard = () => {
  const {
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
    setBrushColor,
    setBrushSize,
    setActiveTool,
    setAiChatbotOpen,
    startDrawing,
    draw,
    stopDrawing,
  } = useWhiteboardCanvas();

  const handleToolClick = (tool) => {
    setAiChatbotOpen(false);
    setActiveTool(tool);
  };

  const handleAiChatbotClick = () => {
    if (!aiChatbotOpen) {
      setActiveTool("select");
    }

    setAiChatbotOpen(!aiChatbotOpen);
  };

  const handleBrushSizeChange = (value) => {
    setBrushSize(Array.isArray(value) ? value[0] : value);
  };

  return (
    <div className="whiteboard-container">
      <div ref={containerRef} className="whiteboard-inner-container">
        <svg className="whiteboard-border">
          <path
            className="whiteboard-border-path"
            d={pathString}
            strokeWidth="5"
          />
        </svg>

        <canvas
          ref={canvasRef}
          className="whiteboard-canvas"
          onMouseDown={startDrawing}
          onMouseMove={draw}
          onMouseUp={stopDrawing}
          onMouseLeave={stopDrawing}
        />
      </div>

      <WhiteboardToolbar
        toolbarRef={toolbarRef}
        popupRef={popupRef}
        activeTool={activeTool}
        showPopup={showPopup}
        aiChatbotOpen={aiChatbotOpen}
        brushColor={brushColor}
        brushSize={brushSize}
        onToolClick={handleToolClick}
        onBrushColorChange={setBrushColor}
        onBrushSizeChange={handleBrushSizeChange}
        onAiChatbotClick={handleAiChatbotClick}
      />
    </div>
  );
};

export default Whiteboard;
