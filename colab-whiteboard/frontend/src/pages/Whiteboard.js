import React, { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import "../styles/Whiteboard.css";
import { useWhiteboardCanvas } from "../features/whiteboard/hooks/useWhiteboardCanvas";
import { WhiteboardToolbar } from "../features/whiteboard/components";
import { useToolbarMotion } from "../features/whiteboard/hooks/useToolbarMotion";
import { boardsService } from "../services/boardsService";
import {
  cloneDocumentState,
  createEmptyDocumentState,
} from "../features/whiteboard/model/documentState";
import {
  setHasBoardsFlag,
  setLastOpenedBoardId,
} from "../services/boardSessionService";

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

const normalizeDocumentState = (value) => {
  if (!value || typeof value !== "object") {
    return createEmptyDocumentState();
  }

  const entitiesById =
    value.entitiesById && typeof value.entitiesById === "object"
      ? value.entitiesById
      : {};
  const order = Array.isArray(value.order)
    ? value.order.filter((id) => typeof id === "string")
    : [];

  return {
    entitiesById,
    order,
  };
};

// Connects whiteboard canvas behavior with toolbar UI and motion state.
const Whiteboard = () => {
  const [searchParams] = useSearchParams();
  const boardId = searchParams.get("boardId") || "";
  const [isBoardLoading, setIsBoardLoading] = useState(Boolean(boardId));
  const [loadError, setLoadError] = useState("");
  const [saveError, setSaveError] = useState("");
  const [isBoardSaving, setIsBoardSaving] = useState(false);
  const saveQueueRef = useRef(Promise.resolve());
  const isBoardReadyRef = useRef(false);
  const activeBoardIdRef = useRef(boardId);

  const {
    shellMode,
    contentMode,
    phase,
    isTransitioning,
    requestMode,
    notifyShellTransitionEnd,
    notifyPanelLayerTransitionEnd,
  } = useToolbarMotion({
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
    replaceDocumentState,
  } = useWhiteboardCanvas({
    visualPanelMode: visualPanelModeForCanvas,
    panelShellMode: shellMode,
    panelPhase: phase,
    onDocumentChange: useCallback((nextDocumentState) => {
      const currentBoardId = activeBoardIdRef.current;
      if (!currentBoardId || !isBoardReadyRef.current) {
        return;
      }

      const documentSnapshot = cloneDocumentState(nextDocumentState);
      saveQueueRef.current = saveQueueRef.current
        .then(async () => {
          setIsBoardSaving(true);
          await boardsService.update(currentBoardId, {
            content: { documentState: documentSnapshot },
          });
          setSaveError("");
        })
        .catch((error) => {
          setSaveError(
            error instanceof Error ? error.message : "Failed to save board",
          );
        })
        .finally(() => {
          setIsBoardSaving(false);
        });
    }, []),
  });

  useEffect(() => {
    activeBoardIdRef.current = boardId;
    saveQueueRef.current = Promise.resolve();
    setLoadError("");
    setSaveError("");

    if (!boardId) {
      isBoardReadyRef.current = false;
      replaceDocumentState(createEmptyDocumentState());
      setIsBoardLoading(false);
      return undefined;
    }

    let cancelled = false;
    setIsBoardLoading(true);
    isBoardReadyRef.current = false;

    boardsService
      .getById(boardId)
      .then((response) => {
        if (cancelled) {
          return;
        }

        const board = response?.data ?? response;
        const nextDocumentState = normalizeDocumentState(
          board?.content?.documentState ?? board?.content,
        );

        replaceDocumentState(nextDocumentState);
        setHasBoardsFlag(true);
        setLastOpenedBoardId(boardId);
        isBoardReadyRef.current = true;
      })
      .catch((error) => {
        if (cancelled) {
          return;
        }

        setLoadError(
          error instanceof Error ? error.message : "Failed to load board",
        );
        replaceDocumentState(createEmptyDocumentState());
        isBoardReadyRef.current = false;
      })
      .finally(() => {
        if (!cancelled) {
          setIsBoardLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [boardId, replaceDocumentState]);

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
      {boardId ? (
        <div
          style={{
            position: "absolute",
            top: 16,
            right: 16,
            zIndex: 20,
            padding: "10px 14px",
            borderRadius: 12,
            background: saveError
              ? "rgba(120, 20, 20, 0.92)"
              : "rgba(20, 20, 20, 0.82)",
            color: "#fff",
            fontSize: 13,
            maxWidth: 360,
            boxShadow: "0 10px 24px rgba(0, 0, 0, 0.18)",
          }}
        >
          {isBoardLoading
            ? "Loading board..."
            : loadError
              ? `Load failed: ${loadError}`
              : isBoardSaving
                ? "Saving board..."
                : saveError
                  ? `Save failed: ${saveError}`
                  : "Board saved"}
        </div>
      ) : null}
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
                    : "auto"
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
        onShellTransitionEnd={notifyShellTransitionEnd}
        onPanelLayerTransitionEnd={notifyPanelLayerTransitionEnd}
      />
    </div>
  );
};

export default Whiteboard;
