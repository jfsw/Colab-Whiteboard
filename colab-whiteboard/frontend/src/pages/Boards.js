import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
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

const Boards = () => {
  const navigate = useNavigate();
  const [activeTool, setActiveTool] = useState("home");
  const [boards, setBoards] = useState([]);
  const [displayedBoards, setDisplayedBoards] = useState([]);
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
    setSelectedBoardIds(displayedBoards.map((board) => board.id));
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

  return (
    <div className="boards-container">
      <div className="boards-toolbar">
        <BoardsToolbar
          boards={boards}
          isLoading={isBoardsLoading}
          loadError={boardsError}
          onRefreshBoards={loadBoards}
          onDisplayedBoardsChange={setDisplayedBoards}
          displayedBoardsCount={displayedBoards.length}
          selectedBoardsCount={selectedBoardIds.length}
          selectedDisplayedBoardsCount={selectedDisplayedBoardCount}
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
            {displayedBoards.map((board) => (
              <article
                key={board.id}
                className="boards-list-card"
                role="listitem"
              >
                <div className="boards-list-card-top">
                  <div className="boards-list-selection-row">
                    <label className="boards-list-selection-label">
                      <input
                        type="checkbox"
                        checked={selectedBoardIds.includes(board.id)}
                        onChange={() => handleToggleBoardSelection(board.id)}
                        aria-label={`Select board ${board.name || "Untitled board"}`}
                      />
                      <span>Select</span>
                    </label>
                  </div>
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
                <div className="boards-list-card-actions">
                  <button
                    type="button"
                    className="boards-list-open-button"
                    onClick={() => handleOpenBoard(board.id)}
                  >
                    Open board
                  </button>
                </div>
              </article>
            ))}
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
