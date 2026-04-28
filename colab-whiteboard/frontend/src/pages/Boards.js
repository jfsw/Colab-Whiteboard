import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { MousePointerClick, MousePointer2 } from "lucide-react";
import BoardsToolbar from "../features/boards/components/BoardsToolbar";
import {
  clearLastOpenedBoardId,
  setHasBoardsFlag,
  setLastOpenedBoardId,
} from "../services/boardSessionService";
import { boardsService } from "../services/boardsService";
import "../styles/Boards.css";

const formatBoardDate = (isoDate) => {
  if (!isoDate) {
    return "Unknown";
  }

  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) {
    return "Unknown";
  }

  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
};

const samplePoints = (points, maxPoints = 90) => {
  if (!Array.isArray(points) || points.length <= maxPoints) {
    return Array.isArray(points) ? points : [];
  }

  const step = Math.ceil(points.length / maxPoints);
  return points.filter((_, index) => index % step === 0);
};

const DEFAULT_PREVIEW_VISIBLE_SPAN = 64;
const DEFAULT_PREVIEW_FADE_LENGTH = 18;

const buildBoardPreviewBackground = (board) => {
  const entitiesById = board?.content?.documentState?.entitiesById;
  if (!entitiesById || typeof entitiesById !== "object") {
    return "";
  }

  const segments = [];

  Object.values(entitiesById).forEach((entity) => {
    if (!entity || typeof entity !== "object") {
      return;
    }

    if (entity.kind === "stroke" && Array.isArray(entity.points)) {
      const points = samplePoints(entity.points).filter(
        (point) => Number.isFinite(point?.x) && Number.isFinite(point?.y),
      );

      if (points.length > 1) {
        segments.push({
          type: "polyline",
          points,
          color: entity.color || "#111111",
          opacity: Number.isFinite(entity.opacity) ? entity.opacity : 1,
          size: Number.isFinite(entity.size) ? entity.size : 2,
        });
      }
      return;
    }

    const hasRect =
      Number.isFinite(entity.x) &&
      Number.isFinite(entity.y) &&
      Number.isFinite(entity.width) &&
      Number.isFinite(entity.height);

    if (hasRect) {
      segments.push({
        type: "rect",
        x: entity.x,
        y: entity.y,
        width: Math.max(8, entity.width),
        height: Math.max(8, entity.height),
        color: entity.color || "#111111",
        opacity: Number.isFinite(entity.opacity) ? entity.opacity : 1,
        size: Number.isFinite(entity.size) ? entity.size : 2,
      });
    }
  });

  if (!segments.length) {
    return "";
  }

  const collectedPoints = [];
  segments.forEach((segment) => {
    if (segment.type === "polyline") {
      segment.points.forEach((point) => collectedPoints.push(point));
      return;
    }

    collectedPoints.push({ x: segment.x, y: segment.y });
    collectedPoints.push({
      x: segment.x + segment.width,
      y: segment.y + segment.height,
    });
  });

  const bounds = collectedPoints.reduce(
    (acc, point) => ({
      minX: Math.min(acc.minX, point.x),
      minY: Math.min(acc.minY, point.y),
      maxX: Math.max(acc.maxX, point.x),
      maxY: Math.max(acc.maxY, point.y),
    }),
    {
      minX: Number.POSITIVE_INFINITY,
      minY: Number.POSITIVE_INFINITY,
      maxX: Number.NEGATIVE_INFINITY,
      maxY: Number.NEGATIVE_INFINITY,
    },
  );

  const viewWidth = 340;
  const viewHeight = 180;
  const padding = 16;
  const sourceWidth = Math.max(1, bounds.maxX - bounds.minX);
  const sourceHeight = Math.max(1, bounds.maxY - bounds.minY);
  const scale = Math.min(
    (viewWidth - padding * 2) / sourceWidth,
    (viewHeight - padding * 2) / sourceHeight,
  );
  const offsetX = (viewWidth - sourceWidth * scale) / 2;
  const offsetY = (viewHeight - sourceHeight * scale) / 2;

  const toViewX = (x) => ((x - bounds.minX) * scale + offsetX).toFixed(2);
  const toViewY = (y) => ((y - bounds.minY) * scale + offsetY).toFixed(2);

  const elements = segments
    .map((segment) => {
      if (segment.type === "polyline") {
        const points = segment.points
          .map((point) => `${toViewX(point.x)},${toViewY(point.y)}`)
          .join(" ");

        return `<polyline fill='none' stroke='${segment.color}' stroke-opacity='${Math.max(0.18, Math.min(1, segment.opacity))}' stroke-width='${Math.max(1, segment.size * Math.max(scale * 0.25, 0.5)).toFixed(2)}' stroke-linecap='round' stroke-linejoin='round' points='${points}' />`;
      }

      return `<rect x='${toViewX(segment.x)}' y='${toViewY(segment.y)}' width='${(segment.width * scale).toFixed(2)}' height='${(segment.height * scale).toFixed(2)}' fill='none' stroke='${segment.color}' stroke-opacity='${Math.max(0.16, Math.min(1, segment.opacity))}' stroke-width='${Math.max(1, segment.size * Math.max(scale * 0.2, 0.45)).toFixed(2)}' rx='6' ry='6' />`;
    })
    .join("");

  const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${viewWidth} ${viewHeight}'><rect width='100%' height='100%' fill='transparent' />${elements}</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
};

const Boards = () => {
  const navigate = useNavigate();
  const [activeTool, setActiveTool] = useState("home");
  const [boards, setBoards] = useState([]);
  const [displayedBoards, setDisplayedBoards] = useState([]);
  const [previewVisibleSpan, setPreviewVisibleSpan] = useState(
    DEFAULT_PREVIEW_VISIBLE_SPAN,
  );
  const [previewFadeLength, setPreviewFadeLength] = useState(
    DEFAULT_PREVIEW_FADE_LENGTH,
  );
  const [selectedBoardIds, setSelectedBoardIds] = useState([]);
  const [isBoardsLoading, setIsBoardsLoading] = useState(true);
  const [isDeletingBoards, setIsDeletingBoards] = useState(false);
  const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = useState(false);
  const [boardsError, setBoardsError] = useState("");
  const [selectionError, setSelectionError] = useState("");

  const loadBoards = useCallback(async () => {
    setIsBoardsLoading(true);
    setBoardsError("");

    try {
      const response = await boardsService.list();
      const nextBoards = Array.isArray(response) ? response : response?.data;
      const normalizedBoards = Array.isArray(nextBoards) ? nextBoards : [];
      setBoards(normalizedBoards);
      setHasBoardsFlag(normalizedBoards.length > 0);
      if (!normalizedBoards.length) {
        clearLastOpenedBoardId();
      }
    } catch (error) {
      setBoards([]);
      setHasBoardsFlag(false);
      setBoardsError(
        error instanceof Error ? error.message : "Failed to load boards",
      );
    } finally {
      setIsBoardsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBoards();
  }, [loadBoards]);

  useEffect(() => {
    setDisplayedBoards(boards);
  }, [boards]);

  useEffect(() => {
    const availableBoardIds = new Set(boards.map((board) => board.id));
    setSelectedBoardIds((prevIds) =>
      prevIds.filter((boardId) => availableBoardIds.has(boardId)),
    );
  }, [boards]);

  const handleToolClick = (tool) => {
    setActiveTool(tool);
  };

  const handleOpenBoard = (boardId) => {
    setLastOpenedBoardId(boardId);
    navigate(`/board?boardId=${encodeURIComponent(boardId)}`);
  };

  const handleBoardCardClick = (boardId) => {
    handleOpenBoard(boardId);
  };

  const handleBoardCardContextMenu = (event, boardId) => {
    event.preventDefault();
    handleToggleBoardSelection(boardId);
  };

  const handleBoardCardKeyDown = (event, boardId) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      handleOpenBoard(boardId);
      return;
    }

    if (
      event.key === "ContextMenu" ||
      (event.shiftKey && event.key === "F10")
    ) {
      event.preventDefault();
      handleToggleBoardSelection(boardId);
    }
  };

  const handleToggleBoardSelection = (boardId) => {
    setSelectionError("");
    setSelectedBoardIds((previousIds) => {
      if (previousIds.includes(boardId)) {
        return previousIds.filter((id) => id !== boardId);
      }

      return [...previousIds, boardId];
    });
  };

  const handleSelectAllDisplayedBoards = () => {
    setSelectionError("");
    const displayedBoardIds = displayedBoards.map((board) => board.id);

    const isEverythingDisplayedSelected =
      displayedBoardIds.length > 0 &&
      displayedBoardIds.every((boardId) => selectedBoardIds.includes(boardId));

    setSelectedBoardIds((previousIds) => {
      if (isEverythingDisplayedSelected) {
        return previousIds.filter(
          (boardId) => !displayedBoardIds.includes(boardId),
        );
      }

      const mergedIds = new Set([...previousIds, ...displayedBoardIds]);
      return Array.from(mergedIds);
    });
  };

  const handleDeleteSelectedBoards = () => {
    if (!selectedBoardIds.length || isDeletingBoards) {
      return;
    }

    setIsDeleteConfirmOpen(true);
  };

  const handleCancelDeleteSelectedBoards = () => {
    if (isDeletingBoards) {
      return;
    }

    setIsDeleteConfirmOpen(false);
  };

  const handleConfirmDeleteSelectedBoards = async () => {
    if (!selectedBoardIds.length || isDeletingBoards) {
      setIsDeleteConfirmOpen(false);
      return;
    }

    setIsDeleteConfirmOpen(false);

    setSelectionError("");
    setIsDeletingBoards(true);
    try {
      const deletionResults = await Promise.allSettled(
        selectedBoardIds.map((boardId) => boardsService.remove(boardId)),
      );

      const failedCount = deletionResults.filter(
        (result) => result.status === "rejected",
      ).length;

      if (failedCount > 0) {
        setSelectionError(
          `Deleted ${selectedBoardIds.length - failedCount} of ${selectedBoardIds.length} boards. Please retry failed deletions.`,
        );
      } else {
        setSelectedBoardIds([]);
      }

      await loadBoards();
    } catch (error) {
      setSelectionError(
        error instanceof Error
          ? error.message
          : "Failed to delete selected boards",
      );
    } finally {
      setIsDeletingBoards(false);
    }
  };

  useEffect(() => {
    if (!isDeleteConfirmOpen) {
      return undefined;
    }

    const handleEscapeKey = (event) => {
      if (event.key === "Escape") {
        handleCancelDeleteSelectedBoards();
      }
    };

    window.addEventListener("keydown", handleEscapeKey);

    return () => {
      window.removeEventListener("keydown", handleEscapeKey);
    };
  }, [isDeleteConfirmOpen, isDeletingBoards]);

  const selectedDisplayedBoardCount = displayedBoards.filter((board) =>
    selectedBoardIds.includes(board.id),
  ).length;
  const isAllDisplayedSelected =
    displayedBoards.length > 0 &&
    selectedDisplayedBoardCount === displayedBoards.length;
  const previewFadeStart = Math.max(
    0,
    100 - previewVisibleSpan - previewFadeLength,
  );
  const previewFadeStop = Math.max(0, 100 - previewVisibleSpan);
  const boardPreviewById = useMemo(
    () =>
      Object.fromEntries(
        displayedBoards.map((board) => [
          board.id,
          buildBoardPreviewBackground(board),
        ]),
      ),
    [displayedBoards],
  );

  return (
    <div className="boards-container">
      <div className="boards-toolbar">
        <BoardsToolbar
          boards={boards}
          isLoading={isBoardsLoading}
          loadError={boardsError}
          onRefreshBoards={loadBoards}
          onDisplayedBoardsChange={setDisplayedBoards}
          previewVisibleSpan={previewVisibleSpan}
          previewFadeLength={previewFadeLength}
          onPreviewVisibleSpanChange={setPreviewVisibleSpan}
          onPreviewFadeLengthChange={setPreviewFadeLength}
          displayedBoardsCount={displayedBoards.length}
          selectedBoardsCount={selectedBoardIds.length}
          selectedDisplayedBoardsCount={selectedDisplayedBoardCount}
          isAllDisplayedSelected={isAllDisplayedSelected}
          isDeletingBoards={isDeletingBoards}
          onSelectAllDisplayedBoards={handleSelectAllDisplayedBoards}
          onDeleteSelectedBoards={handleDeleteSelectedBoards}
          activeTool={activeTool}
          onToolClick={handleToolClick}
        />
      </div>
      <div className="boards-inner-container">
        {isBoardsLoading ? (
          <div className="boards-content-state">Loading boards...</div>
        ) : null}
        {!isBoardsLoading && boardsError ? (
          <div className="boards-content-state boards-content-state--error">
            {boardsError}
          </div>
        ) : null}
        {!isBoardsLoading && !boardsError ? (
          <div className="boards-list-column" role="list" aria-label="Boards">
            {selectedBoardIds.length > 0 ? (
              <div className="boards-list-selection-status" aria-live="polite">
                Selected {selectedBoardIds.length}/{boards.length}
              </div>
            ) : null}
            {selectionError ? (
              <div
                className="boards-content-state boards-content-state--error"
                role="alert"
              >
                {selectionError}
              </div>
            ) : null}
            {displayedBoards.map((board) =>
              (() => {
                const previewBackground = boardPreviewById[board.id] || "";

                return (
                  <article
                    key={board.id}
                    className={`boards-list-card ${selectedBoardIds.includes(board.id) ? "boards-list-card--selected" : ""} ${previewBackground ? "boards-list-card--with-preview" : ""}`}
                    role="listitem"
                    tabIndex={0}
                    aria-label={`${board.name || "Untitled board"}. Left click to open, right click to select.`}
                    onClick={() => handleBoardCardClick(board.id)}
                    onContextMenu={(event) =>
                      handleBoardCardContextMenu(event, board.id)
                    }
                    onKeyDown={(event) => handleBoardCardKeyDown(event, board.id)}
                    style={{
                      "--boards-preview-visible-span": `${previewVisibleSpan}%`,
                      "--boards-preview-fade-length": `${previewFadeLength}%`,
                      "--boards-preview-fade-start": `${previewFadeStart}%`,
                      "--boards-preview-fade-stop": `${previewFadeStop}%`,
                    }}
                  >
                    {previewBackground ? (
                      <div
                        className="boards-list-preview"
                        aria-hidden="true"
                        style={{ backgroundImage: previewBackground }}
                      />
                    ) : null}
                    <div className="boards-list-card-content">
                      <div className="boards-list-card-top">
                        <h3 className="boards-list-title">
                          {board.name || "Untitled board"}
                        </h3>
                        <div className="boards-list-meta">
                          <span className="boards-list-owner">
                            Owner: {board.owner || "unknown"}
                          </span>
                          <span className="boards-list-updated">
                            Updated: {formatBoardDate(board.updatedAt)}
                          </span>
                        </div>
                      </div>
                      <div className="boards-list-card-hints" aria-hidden="true">
                        <span className="boards-list-hint">
                          <MousePointerClick size={14} />
                          <span>Left click opens</span>
                        </span>
                        <span className="boards-list-hint">
                          <MousePointer2 size={14} />
                          <span>Right click selects</span>
                        </span>
                      </div>
                    </div>
                  </article>
                );
              })(),
            )}
            {boards.length === 0 ? (
              <div className="boards-content-state">
                No boards available yet.
              </div>
            ) : null}
            {boards.length > 0 && displayedBoards.length === 0 ? (
              <div className="boards-content-state">
                No boards match current filters.
              </div>
            ) : null}
          </div>
        ) : null}
        {isDeleteConfirmOpen ? (
          <div
            className="boards-modal-overlay"
            role="presentation"
            onClick={handleCancelDeleteSelectedBoards}
          >
            <div
              className="boards-modal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="boards-delete-modal-title"
              aria-describedby="boards-delete-modal-description"
              onClick={(event) => event.stopPropagation()}
            >
              <h3 id="boards-delete-modal-title" className="boards-modal-title">
                Delete selected boards?
              </h3>
              <p
                id="boards-delete-modal-description"
                className="boards-modal-description"
              >
                You are about to delete {selectedBoardIds.length} selected{" "}
                {selectedBoardIds.length === 1 ? "board" : "boards"}. This
                action cannot be undone.
              </p>
              <div className="boards-modal-actions">
                <button
                  type="button"
                  className="boards-modal-button"
                  onClick={handleCancelDeleteSelectedBoards}
                  disabled={isDeletingBoards}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="boards-modal-button boards-modal-button--danger"
                  onClick={handleConfirmDeleteSelectedBoards}
                  disabled={isDeletingBoards}
                >
                  {isDeletingBoards ? "Deleting..." : "Delete"}
                </button>
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
};

export default Boards;
