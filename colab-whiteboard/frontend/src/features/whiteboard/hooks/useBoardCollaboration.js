import { useCallback, useEffect, useRef, useState } from "react";
import { getAuthToken } from "../../../services/authService";
import { cloneDocumentState } from "../model/documentState";

const getCollaborationUrl = (boardId) => {
  const token = getAuthToken();
  const apiBase =
    import.meta.env.VITE_API_URL ||
    (["3000", "4173", "5173"].includes(window.location.port)
      ? "http://localhost:4000"
      : window.location.origin);
  const url = new URL("/collaboration", apiBase);
  url.searchParams.set("boardId", boardId);
  url.searchParams.set("token", token || "");
  return url.toString().replace(/^http/, "ws");
};

export const useBoardCollaboration = ({
  boardId,
  user,
  onRemoteDocument,
  onRemoteCursor,
  onRemoteBoardSize,
} = {}) => {
  const socketRef = useRef(null);
  const revisionRef = useRef(0);
  const reconnectTimerRef = useRef(null);
  const cursorTimersRef = useRef({});
  const cursorFrameRef = useRef(null);
  const pendingCursorRef = useRef(null);
  const [connectionState, setConnectionState] = useState("connecting");
  const [participants, setParticipants] = useState([]);
  const [collaborationError, setCollaborationError] = useState("");

  useEffect(() => {
    if (!boardId || !user || typeof WebSocket === "undefined") {
      setConnectionState("offline");
      return undefined;
    }

    let cancelled = false;
    const connect = () => {
      if (cancelled) {
        return;
      }

      const socket = new WebSocket(getCollaborationUrl(boardId));
      socketRef.current = socket;
      setConnectionState("connecting");

      socket.onopen = () => {
        setConnectionState("connected");
        setCollaborationError("");
      };

      socket.onmessage = (event) => {
        let message;
        try {
          message = JSON.parse(event.data);
        } catch {
          return;
        }

        if (message.type === "snapshot" || message.type === "conflict") {
          revisionRef.current = message.revision;
          onRemoteDocument(cloneDocumentState(message.documentState));
          if (message.type === "conflict") {
            setCollaborationError(
              "Another collaborator changed this board. Your view was updated.",
            );
          }
          return;
        }

        if (message.type === "document") {
          revisionRef.current = message.revision;
          if (message.userId === user.id) {
            return;
          }
          onRemoteDocument(cloneDocumentState(message.documentState));
          return;
        }

        if (message.type === "presence") {
          setParticipants((current) => {
            if (message.action === "joined") {
              return current.some((item) => item.id === message.user.id)
                ? current
                : [...current, message.user];
            }
            return current.filter((item) => item.id !== message.user.id);
          });
          return;
        }

        if (message.type === "cursor") {
          onRemoteCursor(message);
          window.clearTimeout(cursorTimersRef.current[message.user.id]);
          cursorTimersRef.current[message.user.id] = window.setTimeout(() => {
            onRemoteCursor({ ...message, hidden: true });
          }, 3000);
          return;
        }

        if (message.type === "board-size") {
          onRemoteBoardSize?.({
            width: message.width,
            height: message.height,
          });
          return;
        }

        if (message.type === "error") {
          setCollaborationError(message.message);
        }
      };

      socket.onclose = () => {
        if (cancelled) {
          return;
        }
        setConnectionState("offline");
        reconnectTimerRef.current = window.setTimeout(connect, 2000);
      };

      socket.onerror = () => {
        setCollaborationError("Live collaboration is unavailable.");
      };
    };

    connect();
    return () => {
      cancelled = true;
      if (reconnectTimerRef.current) {
        window.clearTimeout(reconnectTimerRef.current);
      }
      socketRef.current?.close();
      socketRef.current = null;
      Object.values(cursorTimersRef.current).forEach((timerId) =>
        window.clearTimeout(timerId),
      );
      cursorTimersRef.current = {};
      if (cursorFrameRef.current !== null) {
        window.cancelAnimationFrame(cursorFrameRef.current);
        cursorFrameRef.current = null;
      }
      pendingCursorRef.current = null;
      setParticipants([]);
    };
  }, [boardId, onRemoteBoardSize, onRemoteCursor, onRemoteDocument, user]);

  const sendDocument = useCallback((documentState) => {
    const socket = socketRef.current;
    if (!socket || socket.readyState !== WebSocket.OPEN) {
      return false;
    }

    socket.send(
      JSON.stringify({
        type: "document",
        baseRevision: revisionRef.current,
        documentState,
      }),
    );
    return true;
  }, []);

  const sendCursor = useCallback((cursor) => {
    pendingCursorRef.current = cursor;
    if (cursorFrameRef.current !== null) {
      return;
    }

    cursorFrameRef.current = window.requestAnimationFrame(() => {
      cursorFrameRef.current = null;
      const socket = socketRef.current;
      const nextCursor = pendingCursorRef.current;
      pendingCursorRef.current = null;
      if (!socket || socket.readyState !== WebSocket.OPEN || !nextCursor) {
        return;
      }
      socket.send(JSON.stringify({ type: "cursor", ...nextCursor }));
    });
  }, []);

  const sendBoardSize = useCallback((size) => {
    const socket = socketRef.current;
    if (!socket || socket.readyState !== WebSocket.OPEN) {
      return false;
    }

    socket.send(JSON.stringify({ type: "board-size", ...size }));
    return true;
  }, []);

  return {
    connectionState,
    participants,
    collaborationError,
    sendDocument,
    sendCursor,
    sendBoardSize,
  };
};
