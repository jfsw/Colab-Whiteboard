import { useCallback, useMemo, useRef, useState } from "react";

// Keeps command history separate from document logic so tools can stay focused on interaction.
export const useCommandHistory = () => {
  const undoStackRef = useRef([]);
  const redoStackRef = useRef([]);
  const [, setVersion] = useState(0);

  const canUndo = undoStackRef.current.length > 0;
  const canRedo = redoStackRef.current.length > 0;

  const bumpVersion = () => {
    setVersion((current) => current + 1);
  };

  // Push a new command entry and clear the redo stack since the future timeline has changed.
  const push = useCallback((entry) => {
    undoStackRef.current = [...undoStackRef.current, entry];
    redoStackRef.current = [];
    bumpVersion();
  }, []);

  // Pop the most recent command entry from the undo stack and push it onto the redo stack.
  const popUndo = useCallback(() => {
    if (!undoStackRef.current.length) {
      return null;
    }

    const poppedEntry = undoStackRef.current[undoStackRef.current.length - 1];
    undoStackRef.current = undoStackRef.current.slice(0, -1);
    redoStackRef.current = [...redoStackRef.current, poppedEntry];
    bumpVersion();
    return poppedEntry;
  }, []);

  // Same but redo
  const popRedo = useCallback(() => {
    if (!redoStackRef.current.length) {
      return null;
    }

    const poppedEntry = redoStackRef.current[redoStackRef.current.length - 1];
    redoStackRef.current = redoStackRef.current.slice(0, -1);
    undoStackRef.current = [...undoStackRef.current, poppedEntry];
    bumpVersion();
    return poppedEntry;
  }, []);

  const reset = useCallback(() => {
    undoStackRef.current = [];
    redoStackRef.current = [];
    bumpVersion();
  }, []);

  return useMemo(
    () => ({
      canUndo,
      canRedo,
      push,
      popUndo,
      popRedo,
      reset,
    }),
    [canRedo, canUndo, popRedo, popUndo, push, reset],
  );
};
