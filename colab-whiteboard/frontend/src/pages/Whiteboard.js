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
  const [boardSize, setBoardSize] = useState({ width: 1600, height: 900 });
  const [isBoardResizeMode, setIsBoardResizeMode] = useState(false);
  const [resizePreviewSize, setResizePreviewSize] = useState(null);
  const boardResizeRef = useRef(null);
  const [isExportPopupOpen, setIsExportPopupOpen] = useState(false);
  const [exportMode, setExportMode] = useState("full");
  const [exportCrop, setExportCrop] = useState({
    x: 0,
    y: 0,
    width: 800,
    height: 600,
  });
  const [exportPreviewUrl, setExportPreviewUrl] = useState("");
  const exportPreviewRef = useRef(null);
  const cropInteractionRef = useRef(null);
  const [isUsersPopupOpen, setIsUsersPopupOpen] = useState(false);
  const isBoardReadyRef = useRef(false);
  const collaborationSendRef = useRef(() => false);
  const [remoteCursors, setRemoteCursors] = useState({});
  const renderedBoardSize = resizePreviewSize || boardSize;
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
    centerOnWorldPoint,
    exportPng,
  } = useWhiteboardCanvas({
    boardSize: renderedBoardSize,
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
  const handleRemoteBoardSize = useCallback((nextSize) => {
    if (
      Number.isInteger(nextSize?.width) &&
      Number.isInteger(nextSize?.height)
    ) {
      setBoardSize({ width: nextSize.width, height: nextSize.height });
      setResizePreviewSize(null);
    }
  }, []);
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
    sendBoardSize,
  } = useBoardCollaboration({
    boardId,
    user,
    onRemoteDocument: handleRemoteDocument,
    onRemoteCursor: handleRemoteCursor,
    onRemoteBoardSize: handleRemoteBoardSize,
  });
  collaborationSendRef.current = sendDocument;

  const onlineUsers = useMemo(
    () => [
      { id: user?.id || "self", name: user?.name || "You", isSelf: true },
      ...participants.map((participant) => ({
        id: participant.id,
        name: participant.name,
        isSelf: false,
      })),
    ],
    [participants, user],
  );

  const setHeaderPopup = (popup) => {
    setIsUsersPopupOpen(popup === "users");
    setIsBoardResizeMode(popup === "resize");
    setIsExportPopupOpen(popup === "export");
    if (popup === "resize") {
      setResizePreviewSize(boardSize);
    } else if (popup !== "resize") {
      setResizePreviewSize(null);
    }
  };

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
        const nextBoardSize = {
          width: Number.isInteger(board?.width) ? board.width : 1600,
          height: Number.isInteger(board?.height) ? board.height : 900,
        };
        setBoardSize(nextBoardSize);
        setExportCrop({
          x: 0,
          y: 0,
          width: Math.min(800, nextBoardSize.width),
          height: Math.min(600, nextBoardSize.height),
        });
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

  const handleExportPng = () => {
    const dataUrl = exportPng({
      mode: exportMode,
      crop: exportMode === "crop" ? exportCrop : undefined,
    });
    if (!dataUrl) {
      return;
    }

    const link = document.createElement("a");
    link.href = dataUrl;
    link.download = `${boardName.replace(/\s+/g, "-").toLowerCase()}.png`;
    link.click();
    setHeaderPopup(null);
  };

  const handleBoardResizePointerDown = (event, direction) => {
    event.preventDefault();
    event.stopPropagation();
    const interaction = {
      direction,
      startX: event.clientX,
      startY: event.clientY,
      initialSize: boardSize,
    };
    boardResizeRef.current = interaction;
    setResizePreviewSize(boardSize);
    event.currentTarget.setPointerCapture?.(event.pointerId);

    const handleMove = (moveEvent) => {
      const scale = Math.max(camera.scale, 0.01);
      const deltaWidth = (moveEvent.clientX - interaction.startX) / scale;
      const deltaHeight = (moveEvent.clientY - interaction.startY) / scale;
      const nextSize = {
        width:
          interaction.direction === "height"
            ? interaction.initialSize.width
            : Math.min(
                10000,
                Math.max(
                  320,
                  Math.round(interaction.initialSize.width + deltaWidth),
                ),
              ),
        height:
          interaction.direction === "width"
            ? interaction.initialSize.height
            : Math.min(
                10000,
                Math.max(
                  240,
                  Math.round(interaction.initialSize.height + deltaHeight),
                ),
              ),
      };
      interaction.latestSize = nextSize;
      setResizePreviewSize(nextSize);
    };

    const handleUp = () => {
      window.removeEventListener("pointermove", handleMove);
      window.removeEventListener("pointerup", handleUp);
      boardResizeRef.current = null;
    };

    window.addEventListener("pointermove", handleMove);
    window.addEventListener("pointerup", handleUp, { once: true });
  };

  const handleBoardResizeDone = async () => {
    const nextSize = resizePreviewSize || boardSize;
    const previousSize = boardSize;
    setBoardSize(nextSize);
    setResizePreviewSize(null);
    setIsBoardResizeMode(false);

    if (
      !boardId ||
      (nextSize.width === previousSize.width &&
        nextSize.height === previousSize.height)
    ) {
      return;
    }

    try {
      await boardsService.update(boardId, nextSize);
      sendBoardSize(nextSize);
    } catch (error) {
      setBoardSize(previousSize);
      setSaveError(
        error instanceof Error ? error.message : "Unable to save board size",
      );
    }
  };

  const updateResizePreviewDimension = (key, value) => {
    const numericValue = Number(value);
    if (!Number.isFinite(numericValue)) {
      return;
    }

    setResizePreviewSize((current) => ({
      ...(current || boardSize),
      [key]: Math.min(
        key === "width" ? 10000 : 10000,
        Math.max(key === "width" ? 320 : 240, Math.round(numericValue)),
      ),
    }));
  };

  useEffect(() => {
    if (!isExportPopupOpen) {
      return;
    }

    setExportPreviewUrl(exportPng({ mode: "full" }) || "");
  }, [documentStateVersion, exportPng, isExportPopupOpen]);

  const updateExportCrop = (key, value) => {
    setExportCrop((current) => ({ ...current, [key]: value }));
  };

  const handleCropPointerDown = (event, interaction = "move") => {
    if (!exportPreviewRef.current) {
      return;
    }

    event.preventDefault();
    const crop = {
      x: Number(exportCrop.x) || 0,
      y: Number(exportCrop.y) || 0,
      width: Number(exportCrop.width) || 1,
      height: Number(exportCrop.height) || 1,
    };
    cropInteractionRef.current = {
      interaction,
      startX: event.clientX,
      startY: event.clientY,
      crop,
    };
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };

  const handleCropPointerMove = (event) => {
    const interaction = cropInteractionRef.current;
    const preview = exportPreviewRef.current;
    if (!interaction || !preview) {
      return;
    }

    const rect = preview.getBoundingClientRect();
    const scaleX = boardSize.width / rect.width;
    const scaleY = boardSize.height / rect.height;
    const deltaX = (event.clientX - interaction.startX) * scaleX;
    const deltaY = (event.clientY - interaction.startY) * scaleY;
    const { crop } = interaction;

    if (interaction.interaction === "resize") {
      setExportCrop((current) => ({
        ...current,
        width: Math.round(
          Math.max(1, Math.min(boardSize.width - crop.x, crop.width + deltaX)),
        ),
        height: Math.round(
          Math.max(
            1,
            Math.min(boardSize.height - crop.y, crop.height + deltaY),
          ),
        ),
      }));
      return;
    }

    setExportCrop((current) => ({
      ...current,
      x: Math.round(
        Math.max(0, Math.min(boardSize.width - crop.width, crop.x + deltaX)),
      ),
      y: Math.round(
        Math.max(0, Math.min(boardSize.height - crop.height, crop.y + deltaY)),
      ),
    }));
  };

  const handleCropPointerUp = () => {
    cropInteractionRef.current = null;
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
        maxX: Math.max(currentBounds.maxX, item.bounds.x + item.bounds.width),
        maxY: Math.max(currentBounds.maxY, item.bounds.y + item.bounds.height),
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
    minX: Math.min(0, cameraWorldBounds.x),
    minY: Math.min(0, cameraWorldBounds.y),
    maxX: Math.max(
      boardSize.width,
      cameraWorldBounds.x + cameraWorldBounds.width,
    ),
    maxY: Math.max(
      boardSize.height,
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

  const handleMinimapClick = useCallback(
    (event) => {
      const svg = event.currentTarget;
      const rect = svg.getBoundingClientRect();
      if (!rect.width || !rect.height) {
        return;
      }

      const worldPoint = {
        x:
          minimapWorldBounds.minX +
          ((event.clientX - rect.left) / rect.width) *
            (minimapWorldBounds.maxX - minimapWorldBounds.minX),
        y:
          minimapWorldBounds.minY +
          ((event.clientY - rect.top) / rect.height) *
            (minimapWorldBounds.maxY - minimapWorldBounds.minY),
      };
      centerOnWorldPoint(worldPoint);
    },
    [centerOnWorldPoint, minimapWorldBounds],
  );

  return (
    <div className="whiteboard-container">
      <header ref={headerRef} className="whiteboard-header">
        <div
          id="whiteboard-users-popup"
          className={`whiteboard-users-popup ${isUsersPopupOpen ? "is-open" : ""}`}
          role="region"
          aria-label="Users online"
          aria-hidden={!isUsersPopupOpen}
        >
          <div className="whiteboard-users-popup-list">
            {onlineUsers.map((onlineUser) => (
              <span className="whiteboard-users-popup-user" key={onlineUser.id}>
                <span className="whiteboard-users-popup-dot" />
                {onlineUser.name}
                {onlineUser.isSelf ? " (you)" : ""}
              </span>
            ))}
          </div>
        </div>
        <div
          className={`whiteboard-users-popup whiteboard-resize-popup ${
            isBoardResizeMode ? "is-open" : ""
          }`}
          role="region"
          aria-label="Resize whiteboard"
          aria-hidden={!isBoardResizeMode}
        >
          <div className="whiteboard-resize-popup-content">
            <label>
              Width
              <input
                type="number"
                min="320"
                max="10000"
                value={(resizePreviewSize || boardSize).width}
                onChange={(event) =>
                  updateResizePreviewDimension("width", event.target.value)
                }
              />
            </label>
            <span>×</span>
            <label>
              Height
              <input
                type="number"
                min="240"
                max="10000"
                value={(resizePreviewSize || boardSize).height}
                onChange={(event) =>
                  updateResizePreviewDimension("height", event.target.value)
                }
              />
            </label>
            <button type="button" onClick={handleBoardResizeDone}>
              Done resizing
            </button>
          </div>
        </div>
        <div
          className={`whiteboard-export-overlay ${
            isExportPopupOpen ? "is-open" : ""
          }`}
          role="region"
          aria-label="Export board"
          aria-hidden={!isExportPopupOpen}
        >
          <div
            className="whiteboard-export-popup"
            role="dialog"
            aria-labelledby="whiteboard-export-title"
          >
            <div className="whiteboard-export-heading">
              <strong id="whiteboard-export-title">Export board</strong>
              <button
                type="button"
                className="whiteboard-export-close"
                onClick={() => setHeaderPopup(null)}
                aria-label="Close export popup"
              >
                ×
              </button>
            </div>
            <div className="whiteboard-export-options">
              <label>
                <input
                  type="radio"
                  name="export-mode"
                  checked={exportMode === "full"}
                  onChange={() => setExportMode("full")}
                />
                Full board ({boardSize.width} × {boardSize.height})
              </label>
              <label>
                <input
                  type="radio"
                  name="export-mode"
                  checked={exportMode === "crop"}
                  onChange={() => setExportMode("crop")}
                />
                Crop an area
              </label>
            </div>
            {exportMode === "crop" ? (
              <>
                <div
                  ref={exportPreviewRef}
                  className="whiteboard-export-preview"
                  style={{
                    backgroundImage: exportPreviewUrl
                      ? `url(${exportPreviewUrl})`
                      : undefined,
                    aspectRatio: `${boardSize.width} / ${boardSize.height}`,
                  }}
                  onPointerMove={handleCropPointerMove}
                  onPointerUp={handleCropPointerUp}
                  onPointerCancel={handleCropPointerUp}
                >
                  <div
                    className="whiteboard-export-crop-selection"
                    style={{
                      left: `${(Number(exportCrop.x) / boardSize.width) * 100}%`,
                      top: `${(Number(exportCrop.y) / boardSize.height) * 100}%`,
                      width: `${(Number(exportCrop.width) / boardSize.width) * 100}%`,
                      height: `${(Number(exportCrop.height) / boardSize.height) * 100}%`,
                    }}
                    onPointerDown={(event) => handleCropPointerDown(event)}
                  >
                    <span>Drag to move</span>
                    <button
                      type="button"
                      className="whiteboard-export-crop-handle"
                      aria-label="Resize crop area"
                      onPointerDown={(event) => {
                        event.stopPropagation();
                        handleCropPointerDown(event, "resize");
                      }}
                    />
                  </div>
                </div>
                <div className="whiteboard-export-crop-fields">
                  {["x", "y", "width", "height"].map((key) => (
                    <label key={key}>
                      {key}
                      <input
                        type="number"
                        min="0"
                        value={exportCrop[key]}
                        onChange={(event) =>
                          updateExportCrop(key, event.target.value)
                        }
                      />
                    </label>
                  ))}
                  <small>
                    Drag the highlighted area or its corner to adjust the crop.
                  </small>
                </div>
              </>
            ) : null}
            <button
              type="button"
              className="whiteboard-export-submit"
              onClick={handleExportPng}
            >
              Download PNG
            </button>
          </div>
        </div>
        <div className="whiteboard-header-main">
          <div className="whiteboard-live-status" aria-live="polite">
            {connectionState === "connected" ? (
              <button
                type="button"
                className="whiteboard-online-count"
                data-active={isUsersPopupOpen ? "true" : undefined}
                onClick={() =>
                  setHeaderPopup(isUsersPopupOpen ? null : "users")
                }
                aria-expanded={isUsersPopupOpen}
                aria-controls="whiteboard-users-popup"
                title="Show users online"
              >
                <span className="whiteboard-collaboration-dot whiteboard-collaboration-dot--connected" />
                <span className="whiteboard-toolbar-label">
                  {onlineUsers.length} online
                </span>
              </button>
            ) : connectionState === "connecting" ? (
              <>
                <span className="whiteboard-collaboration-dot" />
                Connecting...
              </>
            ) : (
              <>
                <span className="whiteboard-collaboration-dot whiteboard-collaboration-dot--offline" />
                Offline
              </>
            )}
            {collaborationError ? (
              <span className="whiteboard-collaboration-error">
                {collaborationError}
              </span>
            ) : null}
          </div>
          <div className="whiteboard-header-actions">
            <button
              type="button"
              className={isBoardResizeMode ? "is-active" : ""}
              onClick={() =>
                setHeaderPopup(isBoardResizeMode ? null : "resize")
              }
              aria-label="Change whiteboard size"
            >
              <span className="whiteboard-toolbar-label">
                {isBoardResizeMode ? "Close resize" : "Resize board"}
              </span>
            </button>

            <button
              type="button"
              className={isExportPopupOpen ? "is-active" : ""}
              onClick={() =>
                setHeaderPopup(isExportPopupOpen ? null : "export")
              }
              aria-expanded={isExportPopupOpen}
            >
              <span className="whiteboard-toolbar-label">Export PNG</span>
            </button>
          </div>
        </div>
      </header>
      {isBoardResizeMode ? (
        <div
          className="whiteboard-resize-controls"
          aria-label="Resize whiteboard"
        >
          <div
            className="whiteboard-resize-size-indicator"
            style={{
              left: camera.x + renderedBoardSize.width * camera.scale - 92,
              top: camera.y + renderedBoardSize.height * camera.scale + 12,
            }}
            aria-live="polite"
          >
            {(resizePreviewSize || boardSize).width} ×{" "}
            {(resizePreviewSize || boardSize).height}
          </div>
          <div
            className="whiteboard-resize-handle whiteboard-resize-handle--right"
            style={{
              left: camera.x + renderedBoardSize.width * camera.scale - 8,
              top:
                camera.y + (renderedBoardSize.height * camera.scale) / 2 - 24,
            }}
            onPointerDown={(event) =>
              handleBoardResizePointerDown(event, "width")
            }
          />
          <div
            className="whiteboard-resize-handle whiteboard-resize-handle--bottom"
            style={{
              left:
                camera.x + (renderedBoardSize.width * camera.scale) / 2 - 24,
              top: camera.y + renderedBoardSize.height * camera.scale - 8,
            }}
            onPointerDown={(event) =>
              handleBoardResizePointerDown(event, "height")
            }
          />
          <div
            className="whiteboard-resize-handle whiteboard-resize-handle--corner"
            style={{
              left: camera.x + renderedBoardSize.width * camera.scale - 14,
              top: camera.y + renderedBoardSize.height * camera.scale - 14,
            }}
            onPointerDown={(event) =>
              handleBoardResizePointerDown(event, "both")
            }
          />
        </div>
      ) : null}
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
          <div className="whiteboard-minimap-meta">
            <div className="whiteboard-minimap-board">
              <span className="whiteboard-minimap-eyebrow">Board</span>
              <strong title={boardName}>{boardName}</strong>
            </div>
            <div
              className="whiteboard-zoom-controls"
              aria-label="Zoom controls"
            >
              <button type="button" onClick={zoomOut} title="Zoom out">
                <span className="whiteboard-toolbar-label">−</span>
              </button>
              <span>{Math.round(camera.scale * 100)}%</span>
              <button type="button" onClick={zoomIn} title="Zoom in">
                <span className="whiteboard-toolbar-label">+</span>
              </button>
              <button type="button" onClick={resetZoom} title="Reset view">
                <span className="whiteboard-toolbar-label">Reset</span>
              </button>
            </div>
          </div>
          <div className="whiteboard-minimap" aria-label="Board minimap">
            <div className="whiteboard-minimap-title">Minimap</div>
            <svg
              role="button"
              tabIndex={0}
              aria-label="Navigate whiteboard"
              onClick={handleMinimapClick}
              key={documentStateVersion}
              viewBox={`0 0 ${minimapWidth} ${minimapHeight}`}
              preserveAspectRatio="xMidYMid meet"
            >
              <rect
                className="whiteboard-minimap-board-bounds"
                x={-minimapWorldBounds.minX}
                y={-minimapWorldBounds.minY}
                width={boardSize.width}
                height={boardSize.height}
              />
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
          onMouseLeave={() => {
            if (!isPanning) {
              stopDrawing();
            }
          }}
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
