import React, { useEffect } from "react";
import "../styles/Whiteboard.css";
import { useWhiteboardCanvas } from "../features/whiteboard/hooks/useWhiteboardCanvas";
import WhiteboardToolbar from "../features/whiteboard/components/WhiteboardToolbar";
import { useToolbarMotion } from "../features/whiteboard/hooks/useToolbarMotion";

const POPUP_TOOLS = [
  "brush",
  "highlighter",
  "shape",
  "line",
  "text",
  "sticky",
  "file",
];

const getPanelIntentMode = (tool, isChatbotOpen) => {
  if (isChatbotOpen) {
    return "chatbot";
  }

  return POPUP_TOOLS.includes(tool) ? "popup" : "closed";
};

const Whiteboard = () => {
  const { shellMode, contentMode, phase, isTransitioning, requestMode } =
    useToolbarMotion({
      initialMode: "closed",
    });

  const visualPanelModeForCanvas =
    shellMode === "closed" && phase === "resizing" && contentMode !== "closed"
      ? contentMode
      : shellMode;

  const {
    canvasRef,
    containerRef,
    toolbarRef,
    auxPanelRef,
    pathString,
    brushColor,
    brushSize,
    activeTool,
    aiChatbotOpen,
    setBrushColor,
    setBrushSize,
    setActiveTool,
    setAiChatbotOpen,
    startDrawing,
    draw,
    stopDrawing,
  } = useWhiteboardCanvas({
    visualPanelMode: visualPanelModeForCanvas,
    panelShellMode: shellMode,
    panelPhase: phase,
  });

  const panelIntentMode = getPanelIntentMode(activeTool, aiChatbotOpen);

  useEffect(() => {
    requestMode(panelIntentMode);
  }, [panelIntentMode, requestMode]);

  const handleToolClick = (tool) => {
    if (POPUP_TOOLS.includes(tool)) {
      setAiChatbotOpen(false);
      setActiveTool(tool);
      return;
    }

    setAiChatbotOpen(false);
    setActiveTool("select");
  };

  const handleAiChatbotClick = () => {
    setAiChatbotOpen((current) => !current);
    setActiveTool("select");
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
            shapeRendering="geometricPrecision"
            vectorEffect="non-scaling-stroke"
            strokeLinecap="round"
            strokeLinejoin="round"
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
        auxPanelRef={auxPanelRef}
        activeTool={activeTool}
        isChatbotActive={aiChatbotOpen}
        panelShellMode={shellMode}
        panelContentMode={contentMode}
        panelPhase={phase}
        isPanelTransitioning={isTransitioning}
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
