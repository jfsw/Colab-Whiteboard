import React, { useEffect, useRef, useState } from "react";
import "../styles/Whiteboard.css";
import { useWhiteboardCanvas } from "../features/whiteboard/hooks/useWhiteboardCanvas";
import WhiteboardToolbar from "../features/whiteboard/components/WhiteboardToolbar";

const Whiteboard = () => {
  const panelSequenceTimeoutsRef = useRef([]);
  const [panelTransition, setPanelTransition] = useState("");

  const FADE_OUT_MS = 220;
  const RESIZE_MS = 360;
  const FADE_IN_MS = 230;

  const {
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
  } = useWhiteboardCanvas();

  const popupTools = [
    "brush",
    "highlighter",
    "shape",
    "line",
    "text",
    "sticky",
    "file",
  ];

  const getPanelMode = (tool, isChatbotOpen) => {
    if (isChatbotOpen) return "chatbot";
    return popupTools.includes(tool) ? "popup" : "closed";
  };

  const clearPanelSequence = () => {
    panelSequenceTimeoutsRef.current.forEach((timeoutId) => {
      window.clearTimeout(timeoutId);
    });
    panelSequenceTimeoutsRef.current = [];
    setPanelTransition("");
  };

  const runPanelSwapSequence = ({ toMode, nextTool }) => {
    const transitionBase =
      toMode === "chatbot" ? "popup-chatbot" : "chatbot-popup";

    setPanelTransition(`${transitionBase}-fade-out`);

    const fadeOutTimeout = window.setTimeout(() => {
      setPanelTransition(`${transitionBase}-resize`);

      if (toMode === "chatbot") {
        setAiChatbotOpen(true);
        setActiveTool("select");
      } else {
        setAiChatbotOpen(false);
        setActiveTool(nextTool);
      }

      const resizeTimeout = window.setTimeout(() => {
        setPanelTransition(`${transitionBase}-fade-in`);

        const fadeInTimeout = window.setTimeout(() => {
          setPanelTransition("");
        }, FADE_IN_MS);

        panelSequenceTimeoutsRef.current.push(fadeInTimeout);
      }, RESIZE_MS);

      panelSequenceTimeoutsRef.current.push(resizeTimeout);
    }, FADE_OUT_MS);

    panelSequenceTimeoutsRef.current.push(fadeOutTimeout);
  };

  useEffect(() => {
    return () => {
      clearPanelSequence();
    };
  }, []);

  const handleToolClick = (tool) => {
    const fromMode = getPanelMode(activeTool, aiChatbotOpen);
    const toMode = getPanelMode(tool, false);

    clearPanelSequence();

    if (fromMode === "chatbot" && toMode === "popup") {
      runPanelSwapSequence({ toMode: "popup", nextTool: tool });
      return;
    }

    setAiChatbotOpen(false);
    setActiveTool(tool);
  };

  const handleAiChatbotClick = () => {
    const fromMode = getPanelMode(activeTool, aiChatbotOpen);

    clearPanelSequence();

    if (!aiChatbotOpen) {
      if (fromMode === "popup") {
        runPanelSwapSequence({ toMode: "chatbot", nextTool: "select" });
        return;
      }

      setAiChatbotOpen(true);
      setActiveTool("select");
      return;
    }

    setAiChatbotOpen(false);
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
        showPopup={showPopup}
        aiChatbotOpen={aiChatbotOpen}
        panelTransition={panelTransition}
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
