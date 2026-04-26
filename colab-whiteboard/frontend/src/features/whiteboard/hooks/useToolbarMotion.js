import { useCallback, useEffect, useRef, useState } from "react";

// Valid high-level visual states for the auxiliary toolbar panel.
const VALID_MODES = new Set(["closed", "popup", "chatbot"]);

// Timing tokens used by the sequential transition phases.
const DEFAULT_DURATIONS = {
  exit: 120,
  resize: 230,
  enter: 140,
};

const resolveMode = (mode) => (VALID_MODES.has(mode) ? mode : "closed");

// Centralized motion state machine for toolbar panel transitions.
export const useToolbarMotion = ({
  initialMode = "closed",
  durations = {},
} = {}) => {
  const resolvedInitialMode = resolveMode(initialMode);
  const timing = {
    ...DEFAULT_DURATIONS,
    ...durations,
  };

  const [shellMode, setShellMode] = useState(resolvedInitialMode);
  const [contentMode, setContentMode] = useState(resolvedInitialMode);
  const [phase, setPhase] = useState("idle");
  const [targetMode, setTargetMode] = useState(resolvedInitialMode);

  const shellModeRef = useRef(shellMode);
  const contentModeRef = useRef(contentMode);
  const phaseRef = useRef(phase);
  const targetModeRef = useRef(targetMode);
  const sequenceRef = useRef({ id: 0 });
  const stageTimerRef = useRef(null);

  useEffect(() => {
    shellModeRef.current = shellMode;
  }, [shellMode]);

  useEffect(() => {
    contentModeRef.current = contentMode;
  }, [contentMode]);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  useEffect(() => {
    targetModeRef.current = targetMode;
  }, [targetMode]);

  // Clears active fallback timer so the newest transition stage controls completion.
  const clearStageTimer = useCallback(() => {
    if (stageTimerRef.current === null) {
      return;
    }

    window.clearTimeout(stageTimerRef.current);
    stageTimerRef.current = null;
  }, []);

  useEffect(() => {
    return () => {
      clearStageTimer();
    };
  }, [clearStageTimer]);

  const handleEnterComplete = useCallback(
    (sequenceId) => {
      if (sequenceRef.current.id !== sequenceId) {
        return;
      }

      clearStageTimer();
      setPhase("idle");
    },
    [clearStageTimer],
  );

  const beginEnter = useCallback(
    (sequenceId, nextMode) => {
      if (sequenceRef.current.id !== sequenceId) {
        return;
      }

      clearStageTimer();
      setPhase("entering");
      setContentMode(nextMode);

      stageTimerRef.current = window.setTimeout(() => {
        handleEnterComplete(sequenceId);
      }, timing.enter + 40);
    },
    [clearStageTimer, handleEnterComplete, timing.enter],
  );

  const handleResizeComplete = useCallback(
    (sequenceId) => {
      if (sequenceRef.current.id !== sequenceId) {
        return;
      }

      clearStageTimer();
      const nextMode = targetModeRef.current;

      if (nextMode === "closed") {
        setContentMode("closed");
        setPhase("idle");
        return;
      }

      beginEnter(sequenceId, nextMode);
    },
    [beginEnter, clearStageTimer],
  );

  const beginResize = useCallback(
    (sequenceId, nextMode) => {
      if (sequenceRef.current.id !== sequenceId) {
        return;
      }

      clearStageTimer();
      setPhase("resizing");
      setShellMode(nextMode);

      stageTimerRef.current = window.setTimeout(() => {
        handleResizeComplete(sequenceId);
      }, timing.resize + 40);
    },
    [clearStageTimer, handleResizeComplete, timing.resize],
  );

  const handleExitComplete = useCallback(
    (sequenceId) => {
      if (sequenceRef.current.id !== sequenceId) {
        return;
      }

      clearStageTimer();
      beginResize(sequenceId, targetModeRef.current);
    },
    [beginResize, clearStageTimer],
  );

  const requestMode = useCallback(
    (nextRawMode) => {
      const nextMode = resolveMode(nextRawMode);
      const currentShellMode = shellModeRef.current;
      const currentContentMode = contentModeRef.current;
      const currentPhase = phaseRef.current;

      setTargetMode(nextMode);

      if (
        currentShellMode === nextMode &&
        currentContentMode === nextMode &&
        currentPhase === "idle"
      ) {
        return;
      }

      clearStageTimer();
      sequenceRef.current.id += 1;
      const currentSequenceId = sequenceRef.current.id;

      const shouldFadeOutCurrentContent =
        currentShellMode !== "closed" &&
        currentContentMode !== "closed" &&
        currentContentMode !== nextMode;

      // Step 1: fade old content out when swapping between visible modes.
      if (shouldFadeOutCurrentContent) {
        setPhase("exiting");
        stageTimerRef.current = window.setTimeout(() => {
          handleExitComplete(currentSequenceId);
        }, timing.exit + 40);
        return;
      }

      beginResize(currentSequenceId, nextMode);
    },
    [beginResize, clearStageTimer, handleExitComplete, timing.exit],
  );

  const notifyShellTransitionEnd = useCallback(() => {
    if (phaseRef.current !== "resizing") {
      return;
    }

    handleResizeComplete(sequenceRef.current.id);
  }, [handleResizeComplete]);

  const notifyPanelLayerTransitionEnd = useCallback(() => {
    if (phaseRef.current === "exiting") {
      handleExitComplete(sequenceRef.current.id);
      return;
    }

    if (phaseRef.current === "entering") {
      handleEnterComplete(sequenceRef.current.id);
    }
  }, [handleEnterComplete, handleExitComplete]);

  return {
    shellMode,
    contentMode,
    phase,
    targetMode,
    isTransitioning: phase !== "idle",
    requestMode,
    notifyShellTransitionEnd,
    notifyPanelLayerTransitionEnd,
  };
};
