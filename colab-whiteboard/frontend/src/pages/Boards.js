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
  const [isBoardsLoading, setIsBoardsLoading] = useState(true);
  const [boardsError, setBoardsError] = useState("");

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

  const handleToolClick = (tool) => {
    setActiveTool(tool);
  };

  const handleOpenBoard = (boardId) => {
    setLastOpenedBoardId(boardId);
    navigate(`/board?boardId=${encodeURIComponent(boardId)}`);
  };

  return (
    <div className="boards-container">
      <div className="boards-toolbar">
        <BoardsToolbar
          boards={boards}
          isLoading={isBoardsLoading}
          loadError={boardsError}
          onRefreshBoards={loadBoards}
          onDisplayedBoardsChange={setDisplayedBoards}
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
            {displayedBoards.map((board) => (
              <article
                key={board.id}
                className="boards-list-card"
                role="listitem"
              >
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
      </div>
    </div>
  );
};

export default Boards;
