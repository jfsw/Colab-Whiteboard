import { useCallback, useEffect, useRef, useState } from "react";

// Valid high-level visual states for the auxiliary toolbar panel.
const VALID_MODES = new Set(["closed", "popup", "chatbot"]);

// Timing tokens used by the sequential transition phases.
const DEFAULT_DURATIONS = {
  exit: 150,
  resize: 300,
  enter: 150,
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
  const sequenceRef = useRef({ id: 0, timers: [] });

  useEffect(() => {
    shellModeRef.current = shellMode;
  }, [shellMode]);

  useEffect(() => {
    contentModeRef.current = contentMode;
  }, [contentMode]);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  // Clears pending transition timers so latest interaction always wins.
  const clearSequence = useCallback(() => {
    sequenceRef.current.timers.forEach((timerId) => {
      window.clearTimeout(timerId);
    });
    sequenceRef.current.timers = [];
  }, []);

  useEffect(() => {
    return () => {
      clearSequence();
    };
  }, [clearSequence]);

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

      clearSequence();
      sequenceRef.current.id += 1;
      const currentSequenceId = sequenceRef.current.id;

      // Step 2: resize panel shell to the target mode height.
      const beginResize = () => {
        if (sequenceRef.current.id !== currentSequenceId) {
          return;
        }

        setPhase("resizing");
        setShellMode(nextMode);

        const resizeTimer = window.setTimeout(() => {
          if (sequenceRef.current.id !== currentSequenceId) {
            return;
          }

          if (nextMode === "closed") {
            setContentMode("closed");
            setPhase("idle");
            return;
          }

          // Step 3: fade new content in after shell resize completes.
          setPhase("entering");
          setContentMode(nextMode);

          const enterTimer = window.setTimeout(() => {
            if (sequenceRef.current.id !== currentSequenceId) {
              return;
            }

            setPhase("idle");
          }, timing.enter);

          sequenceRef.current.timers.push(enterTimer);
        }, timing.resize);

        sequenceRef.current.timers.push(resizeTimer);
      };

      const shouldFadeOutCurrentContent =
        currentShellMode !== "closed" && currentShellMode !== nextMode;

      // Step 1: fade old content out when swapping between visible modes.
      if (shouldFadeOutCurrentContent) {
        setPhase("exiting");

        const exitTimer = window.setTimeout(() => {
          beginResize();
        }, timing.exit);

        sequenceRef.current.timers.push(exitTimer);
        return;
      }

      beginResize();
    },
    [clearSequence, timing.enter, timing.exit, timing.resize],
  );

  return {
    shellMode,
    contentMode,
    phase,
    targetMode,
    isTransitioning: phase !== "idle",
    requestMode,
  };
};
