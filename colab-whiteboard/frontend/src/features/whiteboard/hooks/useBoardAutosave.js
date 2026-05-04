import { useCallback, useRef, useState } from "react";
import { boardsService } from "../../../services/boardsService";

export const useBoardAutosave = ({ boardId = "" } = {}) => {
  const saveQueueRef = useRef(Promise.resolve());
  const generationRef = useRef(0);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState("");

  const resetAutosave = useCallback(() => {
    generationRef.current += 1;
    saveQueueRef.current = Promise.resolve();
    setIsSaving(false);
    setSaveError("");
  }, []);

  const enqueueSave = useCallback(
    (documentSnapshot) => {
      if (!boardId) {
        return;
      }

      const sequence = generationRef.current;
      saveQueueRef.current = saveQueueRef.current
        .then(async () => {
          if (sequence !== generationRef.current) {
            return;
          }

          setIsSaving(true);
          await boardsService.update(boardId, {
            content: { documentState: documentSnapshot },
          });

          if (sequence === generationRef.current) {
            setSaveError("");
          }
        })
        .catch((error) => {
          if (sequence !== generationRef.current) {
            return;
          }

          setSaveError(
            error instanceof Error ? error.message : "Failed to save board",
          );
        })
        .finally(() => {
          if (sequence === generationRef.current) {
            setIsSaving(false);
          }
        });
    },
    [boardId],
  );

  return {
    isSaving,
    saveError,
    setSaveError,
    resetAutosave,
    enqueueSave,
  };
};
