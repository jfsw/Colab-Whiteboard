import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { MousePointerClick, MousePointer2, Pencil } from "lucide-react";
import BoardsToolbar from "../features/boards/components/BoardsToolbar";
import { buildBoardPreviewBackground } from "../features/boards/utils/boardPreview";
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

const DEFAULT_PREVIEW_MODE = "popup";
const DEFAULT_POPUP_PREVIEW_HEIGHT = 192;

const isPreviewZoomInKey = (event) =>
  event.key === "+" || event.key === "=" || event.code === "NumpadAdd";

const isPreviewZoomOutKey = (event) =>
  event.key === "-" || event.key === "_" || event.code === "NumpadSubtract";

const Boards = () => {
  const navigate = useNavigate();
  const [activeTool, setActiveTool] = useState("home");
  const [boards, setBoards] = useState([]);
  const [displayedBoards, setDisplayedBoards] = useState([]);
  const [previewMode, setPreviewMode] = useState(DEFAULT_PREVIEW_MODE);
  const [previewScale, setPreviewScale] = useState(1);
  const [hoveredBoardId, setHoveredBoardId] = useState(null);
  const [selectedBoardIds, setSelectedBoardIds] = useState([]);
  const [isBoardsLoading, setIsBoardsLoading] = useState(true);
  const [isDeletingBoards, setIsDeletingBoards] = useState(false);
  const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = useState(false);
  const [renamingBoard, setRenamingBoard] = useState(null);
  const [renameValue, setRenameValue] = useState("");
  const [renameError, setRenameError] = useState("");
  const [isRenamingBoard, setIsRenamingBoard] = useState(false);
  const [boardActionError, setBoardActionError] = useState("");
  const [sharedBoardId, setSharedBoardId] = useState("");
  const [boardsError, setBoardsError] = useState("");
  const [selectionError, setSelectionError] = useState("");
  const previewCacheRef = useRef(new Map());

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

  useEffect(() => {
    if (!hoveredBoardId) {
      return;
    }

    const isHoveredBoardVisible = displayedBoards.some(
      (board) => board.id === hoveredBoardId,
    );

    if (!isHoveredBoardVisible) {
      setHoveredBoardId(null);
    }
  }, [displayedBoards, hoveredBoardId]);

  const handleToolClick = (tool) => {
    setActiveTool(tool);
  };

  const handleBoardCardMouseEnter = (boardId) => {
    setHoveredBoardId(boardId);
  };

  const handleBoardCardMouseLeave = (boardId) => {
    setHoveredBoardId((currentBoardId) =>
      currentBoardId === boardId ? null : currentBoardId,
    );
  };

  const handleZoomOutPreview = () => {
    setPreviewScale((currentScale) =>
      Math.max(0.5, Number((currentScale - 0.1).toFixed(1))),
    );
  };

  const handleZoomInPreview = () => {
    setPreviewScale((currentScale) =>
      Math.min(2, Number((currentScale + 0.1).toFixed(1))),
    );
  };

  const handleOpenBoard = (boardId) => {
    setLastOpenedBoardId(boardId);
    navigate(`/board?boardId=${encodeURIComponent(boardId)}`);
  };

  const handleBoardCardClick = (boardId) => {
    handleOpenBoard(boardId);
  };

  const handleOpenRename = (event, board) => {
    event.stopPropagation();
    setRenameError("");
    setRenameValue(board.name || "");
    setRenamingBoard(board);
  };

  const handleCancelRename = () => {
    if (!isRenamingBoard) {
      setRenamingBoard(null);
      setRenameError("");
    }
  };

  const handleRenameBoard = async (event) => {
    event.preventDefault();
    const trimmedName = renameValue.trim();

    if (!trimmedName) {
      setRenameError("Board name is required.");
      return;
    }

    setIsRenamingBoard(true);
    setRenameError("");
    try {
      await boardsService.update(renamingBoard.id, { name: trimmedName });
      setRenamingBoard(null);
      await loadBoards();
    } catch (error) {
      setRenameError(
        error instanceof Error ? error.message : "Failed to rename board",
      );
    } finally {
      setIsRenamingBoard(false);
    }
  };

  const handleDuplicateBoard = async (event, boardId) => {
    event.stopPropagation();
    setBoardActionError("");
    try {
      await boardsService.duplicate(boardId);
      await loadBoards();
    } catch (error) {
      setBoardActionError(
        error instanceof Error ? error.message : "Failed to duplicate board",
      );
    }
  };

  const handleCreateShareLink = async (event, boardId) => {
    event.stopPropagation();
    setBoardActionError("");
    try {
      const response = await boardsService.createShareLink(boardId);
      const shareUrl = `${window.location.origin}${response.data.path}`;
      await navigator.clipboard?.writeText(shareUrl);
      setSharedBoardId(boardId);
    } catch (error) {
      setBoardActionError(
        error instanceof Error ? error.message : "Failed to create share link",
      );
    }
  };

  const handleBoardCardContextMenu = (event, boardId) => {
    event.preventDefault();
    handleToggleBoardSelection(boardId);
  };

  const handleBoardCardKeyDown = (event, boardId) => {
    if (previewMode === "popup" && hoveredBoardId === boardId) {
      if (isPreviewZoomInKey(event)) {
        event.preventDefault();
        handleZoomInPreview();
        return;
      }

      if (isPreviewZoomOutKey(event)) {
        event.preventDefault();
        handleZoomOutPreview();
        return;
      }
    }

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

  useEffect(() => {
    if (previewMode !== "popup" || !hoveredBoardId) {
      return undefined;
    }

    const handleWindowKeyDown = (event) => {
      const target = event.target;
      const isTypingTarget =
        target instanceof HTMLElement &&
        (target.isContentEditable ||
          target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT");

      if (isTypingTarget) {
        return;
      }

      if (isPreviewZoomInKey(event)) {
        event.preventDefault();
        handleZoomInPreview();
        return;
      }

      if (isPreviewZoomOutKey(event)) {
        event.preventDefault();
        handleZoomOutPreview();
      }
    };

    window.addEventListener("keydown", handleWindowKeyDown);

    return () => {
      window.removeEventListener("keydown", handleWindowKeyDown);
    };
  }, [hoveredBoardId, previewMode]);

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

  const handleCancelDeleteSelectedBoards = useCallback(() => {
    if (isDeletingBoards) {
      return;
    }

    setIsDeleteConfirmOpen(false);
  }, [isDeletingBoards]);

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
  }, [isDeleteConfirmOpen, handleCancelDeleteSelectedBoards]);

  const selectedDisplayedBoardCount = displayedBoards.filter((board) =>
    selectedBoardIds.includes(board.id),
  ).length;
  const isAllDisplayedSelected =
    displayedBoards.length > 0 &&
    selectedDisplayedBoardCount === displayedBoards.length;
  const boardPreviewById = useMemo(() => {
    const nextPreviewById = {};
    const activeCacheKeys = new Set();

    displayedBoards.forEach((board) => {
      const cacheKey = `${board.id}:${board.updatedAt || ""}`;
      activeCacheKeys.add(cacheKey);

      if (!previewCacheRef.current.has(cacheKey)) {
        previewCacheRef.current.set(
          cacheKey,
          buildBoardPreviewBackground(board),
        );
      }

      nextPreviewById[board.id] = previewCacheRef.current.get(cacheKey) || "";
    });

    for (const existingKey of previewCacheRef.current.keys()) {
      if (!activeCacheKeys.has(existingKey)) {
        previewCacheRef.current.delete(existingKey);
      }
    }

    return nextPreviewById;
  }, [displayedBoards]);
  return (
    <div className="boards-container">
      <div className="boards-toolbar">
        <BoardsToolbar
          boards={boards}
          isLoading={isBoardsLoading}
          loadError={boardsError}
          onRefreshBoards={loadBoards}
          onDisplayedBoardsChange={setDisplayedBoards}
          previewMode={previewMode}
          onPreviewModeChange={setPreviewMode}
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
        {boardActionError ? (
          <div className="boards-content-state boards-content-state--error" role="alert">
            {boardActionError}
          </div>
        ) : null}
        {isBoardsLoading ? (
          <div className="boards-content-state">Loading boards...</div>
        ) : null}
        {!isBoardsLoading && boardsError ? (
          <div className="boards-content-state boards-content-state--error">
            {boardsError}
          </div>
        ) : null}
        {!isBoardsLoading && !boardsError ? (
          <div
            className={`boards-list-column ${hoveredBoardId ? "boards-list-column--popup-active" : ""}`}
            role="list"
            aria-label="Boards"
          >
            {displayedBoards.map((board) =>
              (() => {
                const previewBackground = boardPreviewById[board.id] || "";
                const isPopupPreviewOpen = hoveredBoardId === board.id;

                return (
                  <div
                    key={board.id}
                    className={`boards-list-item ${isPopupPreviewOpen ? "boards-list-item--popup-open" : ""}`}
                    role="presentation"
                    onMouseEnter={() => handleBoardCardMouseEnter(board.id)}
                    onMouseLeave={() => handleBoardCardMouseLeave(board.id)}
                    onClick={() => handleBoardCardClick(board.id)}
                  >
                    <div
                      className={`boards-list-popup ${isPopupPreviewOpen ? "boards-list-popup--open" : ""}`}
                      aria-hidden={!isPopupPreviewOpen}
                      style={{
                        "--boards-popup-preview-height": `${DEFAULT_POPUP_PREVIEW_HEIGHT}px`,
                      }}
                    >
                      <div
                        className="boards-list-popup-card"
                        onContextMenu={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          handleToggleBoardSelection(board.id);
                        }}
                        style={{
                          backgroundImage: previewBackground,
                          backgroundSize: `${Math.round(previewScale * 100)}%`,
                        }}
                      >
                        <div
                          className="boards-list-popup-scale-controls"
                          onClick={(event) => event.stopPropagation()}
                        >
                          <button
                            type="button"
                            aria-label="Zoom out preview"
                            title="Zoom out preview"
                            onClick={handleZoomOutPreview}
                          >
                            -
                          </button>
                          <span className="boards-list-popup-scale-value">
                            {Math.round(previewScale * 100)}%
                          </span>
                          <button
                            type="button"
                            aria-label="Zoom in preview"
                            title="Zoom in preview"
                            onClick={handleZoomInPreview}
                          >
                            +
                          </button>
                        </div>

                        <div className="boards-list-popup-card-overlay" />
                        <div className="boards-list-popup-card-content">
                          <h3 className="boards-list-popup-title">
                            {board.name || "Untitled board"}
                          </h3>
                          <div className="boards-list-popup-meta">
                            <span>Owner: {board.owner || "unknown"}</span>
                            <span>
                              Updated: {formatBoardDate(board.updatedAt)}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                    <article
                      className={`boards-list-card ${selectedBoardIds.includes(board.id) ? "boards-list-card--selected" : ""}`}
                      role="listitem"
                      tabIndex={0}
                      aria-label={`${board.name || "Untitled board"}. Left click to open, right click to select.`}
                      onContextMenu={(event) =>
                        handleBoardCardContextMenu(event, board.id)
                      }
                      onKeyDown={(event) =>
                        handleBoardCardKeyDown(event, board.id)
                      }
                    >
                      <div className="boards-list-card-content">
                        <div className="boards-list-card-top">
                          <div className="boards-list-title-row">
                            <h3 className="boards-list-title">
                              {board.name || "Untitled board"}
                            </h3>
                            <button
                              type="button"
                              className="boards-list-edit-button"
                              aria-label={`Rename ${board.name || "board"}`}
                              title="Rename board"
                              onClick={(event) =>
                                handleOpenRename(event, board)
                              }
                            >
                              <Pencil size={14} />
                            </button>
                          </div>
                          <div className="boards-list-meta">
                            <span className="boards-list-owner">
                              Owner: {board.owner || "unknown"}
                            </span>
                            <span className="boards-list-updated">
                              Updated: {formatBoardDate(board.updatedAt)}
                            </span>
                          </div>
                        </div>
                        <div
                          className="boards-list-card-hints"
                          aria-hidden="true"
                        >
                          <span className="boards-list-hint">
                            <MousePointerClick size={14} />
                            <span>Left click opens</span>
                          </span>
                          <span className="boards-list-hint">
                            <MousePointer2 size={14} />
                            <span>Right click selects</span>
                          </span>
                        </div>
                        <div
                          className="boards-list-card-actions"
                          onClick={(event) => event.stopPropagation()}
                        >
                          <button
                            type="button"
                            className="boards-card-action"
                            onClick={(event) =>
                              handleDuplicateBoard(event, board.id)
                            }
                          >
                            Duplicate
                          </button>
                          {board.role === "owner" ? (
                            <button
                              type="button"
                              className="boards-card-action"
                              onClick={(event) =>
                                handleCreateShareLink(event, board.id)
                              }
                            >
                              {sharedBoardId === board.id
                                ? "Link copied"
                                : "Share link"}
                            </button>
                          ) : null}
                        </div>
                      </div>
                    </article>
                  </div>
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
        {selectedBoardIds.length > 0 ? (
          <div className="boards-bottom-status-bar">
            <div className="boards-list-selection-status" aria-live="polite">
              Selected {selectedBoardIds.length}/{boards.length}
            </div>
            {selectionError ? (
              <div
                className="boards-content-state boards-content-state--error boards-bottom-status-error"
                role="alert"
              >
                {selectionError}
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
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
              {selectedBoardIds.length === 1 ? "board" : "boards"}. This action
              cannot be undone.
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
      {renamingBoard ? (
        <div
          className="boards-modal-overlay"
          role="presentation"
          onClick={handleCancelRename}
        >
          <form
            className="boards-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="boards-rename-modal-title"
            onSubmit={handleRenameBoard}
            onClick={(event) => event.stopPropagation()}
          >
            <h3 id="boards-rename-modal-title" className="boards-modal-title">
              Rename board
            </h3>
            <label className="boards-modal-field">
              <span className="boards-modal-description">Board name</span>
              <input
                className="boards-popup-input"
                value={renameValue}
                onChange={(event) => setRenameValue(event.target.value)}
                autoFocus
                disabled={isRenamingBoard}
              />
            </label>
            {renameError ? (
              <div className="boards-inline-error" role="alert">
                {renameError}
              </div>
            ) : null}
            <div className="boards-modal-actions">
              <button
                type="button"
                className="boards-modal-button"
                onClick={handleCancelRename}
                disabled={isRenamingBoard}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="boards-modal-button boards-modal-button--primary"
                disabled={isRenamingBoard}
              >
                {isRenamingBoard ? "Renaming..." : "Rename"}
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
};

export default Boards;
