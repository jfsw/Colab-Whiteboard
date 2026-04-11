import React, { useEffect } from "react";
import "../styles/Whiteboard.css";
import { useWhiteboardCanvas } from "../features/whiteboard/hooks/useWhiteboardCanvas";
import { WhiteboardToolbar } from "../features/whiteboard/components";
import { useToolbarMotion } from "../features/whiteboard/hooks/useToolbarMotion";

// Tools that require the auxiliary popup panel.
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

// Connects whiteboard canvas behavior with toolbar UI and motion state.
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
    isPanning,
    isMovingSelection,
    isResizingSelection,
    brushColor,
    brushSize,
    activeTool,
    aiChatbotOpen,
    toolOptions,
    canUndo,
    canRedo,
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
  } = useWhiteboardCanvas({
    visualPanelMode: visualPanelModeForCanvas,
    panelShellMode: shellMode,
    panelPhase: phase,
  });

  const panelIntentMode = getPanelIntentMode(activeTool, aiChatbotOpen);

  // The motion hook handles transitions; this effect only updates target mode intent.
  useEffect(() => {
    requestMode(panelIntentMode);
  }, [panelIntentMode, requestMode]);

  // Tool selection closes chatbot and switches into popup or primary mode.
  const handleToolClick = (tool) => {
    if (POPUP_TOOLS.includes(tool)) {
      setAiChatbotOpen(false);
      setActiveTool(tool);
      return;
    }

    setAiChatbotOpen(false);
    setActiveTool("select");
  };

  // Chatbot toggles independently and resets active drawing tool to select.
  const handleAiChatbotClick = () => {
    setAiChatbotOpen((current) => !current);
    setActiveTool("select");
  };

  // MUI slider may emit array values; normalize to a single numeric brush size.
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
          style={{
            cursor:
              activeTool === "select"
                ? isPanning || isMovingSelection
                  ? "grabbing"
                  : isResizingSelection
                    ? "nwse-resize"
                    : "grab"
                : "crosshair",
          }}
          onMouseDown={startDrawing}
          onMouseMove={draw}
          onMouseUp={stopDrawing}
          onMouseLeave={stopDrawing}
          onDoubleClick={handleCanvasDoubleClick}
          onWheel={handleWheel}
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
        canUndo={canUndo}
        canRedo={canRedo}
        onUndo={undo}
        onRedo={redo}
        toolOptions={toolOptions}
        onToolOptionChange={updateToolOption}
      />
    </div>
  );
};

export default Whiteboard;
