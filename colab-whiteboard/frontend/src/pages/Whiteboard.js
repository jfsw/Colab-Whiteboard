import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useSearchParams } from "react-router-dom";
import "../styles/Whiteboard.css";
import { useWhiteboardCanvas } from "../features/whiteboard/hooks/useWhiteboardCanvas";
import { useBoardAutosave } from "../features/whiteboard/hooks/useBoardAutosave";
import { WhiteboardToolbar } from "../features/whiteboard/components";
import { useToolbarMotion } from "../features/whiteboard/hooks/useToolbarMotion";
import { useBoardCollaboration } from "../features/whiteboard/hooks/useBoardCollaboration";
import { useAuth } from "../context/AuthContext";
import { getEntityBounds } from "../features/whiteboard/tools";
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
  "eraser",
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

const getMinimapEntity = (entity, offset) => {
  const color = entity.color || "#64748b";
  const strokeWidth = Math.max(1.5, (entity.size || 2) * 0.8);
  const translatePoint = (point) => ({
    x: point.x - offset.minX,
    y: point.y - offset.minY,
  });

  if (entity.kind === "stroke" && Array.isArray(entity.points)) {
    const points = entity.points.map(translatePoint);
    return (
      <polyline
        key={entity.id}
        points={points.map((point) => `${point.x},${point.y}`).join(" ")}
        fill="none"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    );
  }

  if (entity.kind === "line") {
    const start = translatePoint({ x: entity.x1, y: entity.y1 });
    const end = translatePoint({ x: entity.x2, y: entity.y2 });
    return (
      <line
        key={entity.id}
        x1={start.x}
        y1={start.y}
        x2={end.x}
        y2={end.y}
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
      />
    );
  }

  const bounds = {
    x: entity.x - offset.minX,
    y: entity.y - offset.minY,
    width: Math.max(2, entity.width || 0),
    height: Math.max(2, entity.height || 0),
  };

  if (entity.kind === "shape" || entity.kind === "rect") {
    if (entity.shapeType === "ellipse") {
      return (
        <ellipse
          key={entity.id}
          cx={bounds.x + bounds.width / 2}
          cy={bounds.y + bounds.height / 2}
          rx={bounds.width / 2}
          ry={bounds.height / 2}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
        />
      );
    }

    if (entity.shapeType === "triangle") {
      return (
        <polygon
          key={entity.id}
          points={`${bounds.x + bounds.width / 2},${bounds.y} ${bounds.x + bounds.width},${bounds.y + bounds.height} ${bounds.x},${bounds.y + bounds.height}`}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
        />
      );
    }

    return (
      <rect
        key={entity.id}
        {...bounds}
        fill="none"
        stroke={color}
        strokeWidth={strokeWidth}
      />
    );
  }

  if (entity.kind === "text") {
    return (
      <text
        key={entity.id}
        x={bounds.x}
        y={bounds.y + Math.max(8, entity.size || 10)}
        fill={color}
        fontSize={Math.max(8, entity.size || 10)}
      >
        {String(entity.text || "").slice(0, 24)}
      </text>
    );
  }

  return (
    <rect
      key={entity.id}
      {...bounds}
      rx={entity.kind === "sticky" ? 3 : 0}
      fill={color}
      fillOpacity="0.28"
      stroke={color}
      strokeWidth={strokeWidth}
    />
  );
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
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const boardId = searchParams.get("boardId") || "";
  const [isBoardLoading, setIsBoardLoading] = useState(Boolean(boardId));
  const [loadError, setLoadError] = useState("");
  const [boardName, setBoardName] = useState("Untitled board");
  const importInputRef = useRef(null);
  const isBoardReadyRef = useRef(false);
  const collaborationSendRef = useRef(() => false);
  const [remoteCursors, setRemoteCursors] = useState({});
  const {
    isSaving: isBoardSaving,
    saveError,
    setSaveError,
    resetAutosave,
    enqueueSave,
  } = useBoardAutosave({ boardId });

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
    headerRef,
    minimapRef,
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
    documentState,
    documentStateVersion,
    camera,
    zoomIn,
    zoomOut,
    resetZoom,
  } = useWhiteboardCanvas({
    visualPanelMode: visualPanelModeForCanvas,
    panelShellMode: shellMode,
    panelPhase: phase,
    onDocumentChange: useCallback(
      (nextDocumentState) => {
        if (!boardId || !isBoardReadyRef.current) {
          return;
        }

        const documentSnapshot = cloneDocumentState(nextDocumentState);
        if (!collaborationSendRef.current(documentSnapshot)) {
          enqueueSave(documentSnapshot);
        }
      },
      [boardId, enqueueSave],
    ),
  });

  const handleRemoteDocument = useCallback(
    (nextDocumentState) => {
      replaceDocumentState(nextDocumentState);
      isBoardReadyRef.current = true;
    },
    [replaceDocumentState],
  );
  const handleRemoteCursor = useCallback((cursor) => {
    setRemoteCursors((current) => {
      const next = { ...current };
      if (cursor.hidden) {
        delete next[cursor.user.id];
      } else {
        next[cursor.user.id] = {
          user: cursor.user,
          x: cursor.x,
          y: cursor.y,
        };
      }
      return next;
    });
  }, []);
  const {
    connectionState,
    participants,
    collaborationError,
    sendDocument,
    sendCursor,
  } = useBoardCollaboration({
    boardId,
    user,
    onRemoteDocument: handleRemoteDocument,
    onRemoteCursor: handleRemoteCursor,
  });
  collaborationSendRef.current = sendDocument;

  useEffect(() => {
    resetAutosave();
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

        setBoardName(board?.name || "Untitled board");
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
  }, [boardId, replaceDocumentState, resetAutosave, setSaveError]);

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

  const downloadFile = (name, content, type) => {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = name;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleExportJson = () => {
    downloadFile(
      `${boardName.replace(/\s+/g, "-").toLowerCase()}.json`,
      JSON.stringify(documentState, null, 2),
      "application/json",
    );
  };

  const handleExportPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }
    const link = document.createElement("a");
    link.href = canvas.toDataURL("image/png");
    link.download = `${boardName.replace(/\s+/g, "-").toLowerCase()}.png`;
    link.click();
  };

  const handleImportJson = (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) {
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const imported = normalizeDocumentState(JSON.parse(reader.result));
        replaceDocumentState(imported);
        enqueueSave(imported);
      } catch {
        setSaveError("Could not import that JSON whiteboard file.");
      }
    };
    reader.readAsText(file);
  };

  const boardStatus = isBoardLoading
    ? "Loading board..."
    : loadError
      ? `Load failed: ${loadError}`
      : isBoardSaving
        ? "Saving board..."
        : saveError
          ? `Save failed: ${saveError}`
          : null;

  const handleCanvasMouseMove = (event) => {
    draw(event);
    sendCursor({ x: event.clientX, y: event.clientY, scale: 1 });
  };

  const minimapData = useMemo(() => {
    const entities = Object.values(documentState.entitiesById)
      .map((entity) => ({ entity, bounds: getEntityBounds(entity) }))
      .filter(({ bounds }) => bounds && Number.isFinite(bounds.x));
    const bounds = entities.reduce(
      (currentBounds, item) => ({
        minX: Math.min(currentBounds.minX, item.bounds.x),
        minY: Math.min(currentBounds.minY, item.bounds.y),
        maxX: Math.max(
          currentBounds.maxX,
          item.bounds.x + item.bounds.width,
        ),
        maxY: Math.max(
          currentBounds.maxY,
          item.bounds.y + item.bounds.height,
        ),
      }),
      { minX: 0, minY: 0, maxX: 1000, maxY: 700 },
    );
    return { entities, bounds };
  }, [documentState, documentStateVersion]);
  const minimapEntities = minimapData.entities;
  const minimapBounds = minimapData.bounds;
  const cameraWorldBounds = {
    x: -camera.x / camera.scale,
    y: -camera.y / camera.scale,
    width: camera.width / camera.scale,
    height: camera.height / camera.scale,
  };
  const minimapWorldBounds = {
    minX: Math.min(minimapBounds.minX, cameraWorldBounds.x),
    minY: Math.min(minimapBounds.minY, cameraWorldBounds.y),
    maxX: Math.max(
      minimapBounds.maxX,
      cameraWorldBounds.x + cameraWorldBounds.width,
    ),
    maxY: Math.max(
      minimapBounds.maxY,
      cameraWorldBounds.y + cameraWorldBounds.height,
    ),
  };
  const minimapWidth = Math.max(
    100,
    minimapWorldBounds.maxX - minimapWorldBounds.minX,
  );
  const minimapHeight = Math.max(
    70,
    minimapWorldBounds.maxY - minimapWorldBounds.minY,
  );

  return (
    <div className="whiteboard-container">
      <header ref={headerRef} className="whiteboard-header">
        <h1>{boardName}</h1>
        <div className="whiteboard-header-actions">
          <button type="button" onClick={zoomOut} title="Zoom out">−</button>
          <span>{Math.round(camera.scale * 100)}%</span>
          <button type="button" onClick={zoomIn} title="Zoom in">+</button>
          <button type="button" onClick={resetZoom}>Reset view</button>
          <button type="button" onClick={handleExportJson}>Export JSON</button>
          <button type="button" onClick={handleExportPng}>Export PNG</button>
          <button type="button" onClick={() => importInputRef.current?.click()}>
            Import JSON
          </button>
          <input
            ref={importInputRef}
            type="file"
            accept="application/json,.json"
            hidden
            onChange={handleImportJson}
          />
        </div>
      </header>
      {boardId && boardStatus ? (
        <div
          className="whiteboard-board-status"
          style={{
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
          {boardStatus}
        </div>
      ) : null}
      <div ref={containerRef} className="whiteboard-inner-container">
        <div ref={minimapRef} className="whiteboard-collaboration-dock">
          <div className="whiteboard-collaboration-status" aria-live="polite">
            <span
              className={`whiteboard-collaboration-dot whiteboard-collaboration-dot--${connectionState}`}
            />
            {connectionState === "connected"
              ? `${participants.length + 1} collaborator${participants.length === 0 ? "" : "s"}`
              : connectionState === "connecting"
                ? "Connecting..."
                : "Offline mode"}
            {collaborationError ? (
              <span className="whiteboard-collaboration-error">
                {collaborationError}
              </span>
            ) : null}
          </div>
          <div className="whiteboard-collaborators" aria-label="Collaborators">
            <span className="whiteboard-collaborators-label">Here now</span>
            <span className="whiteboard-collaborator whiteboard-collaborator--self">
              {user?.name || "You"}
            </span>
            {participants.map((participant) => (
              <span className="whiteboard-collaborator" key={participant.id}>
                {participant.name}
              </span>
            ))}
          </div>
          <div className="whiteboard-minimap" aria-label="Board minimap">
          <div className="whiteboard-minimap-title">Minimap</div>
          <svg
            key={documentStateVersion}
            viewBox={`0 0 ${minimapWidth} ${minimapHeight}`}
            preserveAspectRatio="xMidYMid meet"
          >
            {minimapEntities.map(({ entity }) =>
              getMinimapEntity(entity, minimapWorldBounds),
            )}
            <rect
              className="whiteboard-minimap-viewport"
              x={cameraWorldBounds.x - minimapWorldBounds.minX}
              y={cameraWorldBounds.y - minimapWorldBounds.minY}
              width={Math.max(1, cameraWorldBounds.width)}
              height={Math.max(1, cameraWorldBounds.height)}
              vectorEffect="non-scaling-stroke"
            />
          </svg>
          </div>
        </div>
        {Object.values(remoteCursors).map((cursor) => (
          <div
            key={cursor.user.id}
            className="whiteboard-remote-cursor"
            style={{ left: cursor.x, top: cursor.y }}
          >
            <span className="whiteboard-remote-cursor-label">
              {cursor.user.name}
            </span>
          </div>
        ))}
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
          onMouseMove={handleCanvasMouseMove}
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
