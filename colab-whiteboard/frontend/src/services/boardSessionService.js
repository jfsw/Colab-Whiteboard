const HAS_BOARDS_KEY = "whiteboard.hasBoards";
const LAST_OPENED_BOARD_ID_KEY = "whiteboard.lastOpenedBoardId";
const BOARD_SESSION_EVENT = "whiteboard-board-session-change";

const isBrowser = () => typeof window !== "undefined";

const emitSessionChange = () => {
  if (!isBrowser()) {
    return;
  }

  window.dispatchEvent(new Event(BOARD_SESSION_EVENT));
};

export const getHasBoardsFlag = () => {
  if (!isBrowser()) {
    return false;
  }

  return window.localStorage.getItem(HAS_BOARDS_KEY) === "1";
};

export const setHasBoardsFlag = (hasBoards) => {
  if (!isBrowser()) {
    return;
  }

  window.localStorage.setItem(HAS_BOARDS_KEY, hasBoards ? "1" : "0");
  emitSessionChange();
};

export const getLastOpenedBoardId = () => {
  if (!isBrowser()) {
    return "";
  }

  return window.localStorage.getItem(LAST_OPENED_BOARD_ID_KEY) || "";
};

export const setLastOpenedBoardId = (boardId) => {
  if (!isBrowser()) {
    return;
  }

  if (!boardId) {
    window.localStorage.removeItem(LAST_OPENED_BOARD_ID_KEY);
  } else {
    window.localStorage.setItem(LAST_OPENED_BOARD_ID_KEY, boardId);
  }

  emitSessionChange();
};

export const clearLastOpenedBoardId = () => {
  setLastOpenedBoardId("");
};

export const BOARD_SESSION_CHANGE_EVENT = BOARD_SESSION_EVENT;