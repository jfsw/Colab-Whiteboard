import { useCallback, useState } from "react";
import {
  addEntity,
  cloneDocumentState,
  removeEntities,
  resizeEntity,
  translateEntities,
} from "../model/documentState";
import { clampSize, pointInRect } from "./pointerUtils";
import {
  appendBrushPoint,
  appendHighlighterPoint,
  createBrushDraft,
  createFileEntity,
  createHighlighterDraft,
  createLineDraft,
  createMarqueeDraft,
  createShapeDraft,
  createStickyEntity,
  createTextEntity,
  finalizeBrushEntity,
  finalizeHighlighterEntity,
  finalizeLineEntity,
  finalizeShapeEntity,
  getEntityBounds,
  hitSelectionTarget,
  normalizeRect,
  resolveMarqueeSelection,
  updateLineDraft,
  updateMarqueeDraft,
  updateShapeDraft,
  hitEntity,
} from "../tools";
import { getResizeHandleRect } from "../canvas/rendering";

const ERASABLE_KINDS = new Set(["stroke", "line", "shape", "rect"]);

const collectEraseIdsAtPoint = (documentState, point, radius) =>
  documentState.order.filter((entityId) => {
    const entity = documentState.entitiesById[entityId];
    if (!entity || !ERASABLE_KINDS.has(entity.kind)) {
      return false;
    }

    return hitEntity(entity, point, radius);
  });

export const usePointerInteractions = ({
  activeTool,
  brushColor,
  brushSize,
  toolOptions,
  getMousePos,
  toWorldPoint,
  scheduleRender,
  commitDocument,
  promptForEntityText,
  setSelectedEntityIds,
  viewportRef,
  documentRef,
  draftRef,
  marqueeRef,
  selectionRef,
  panRef,
  moveSelectionRef,
  resizeRef,
  eraserRef,
  clampViewport = (viewport) => viewport,
}) => {
  const [isPanning, setIsPanning] = useState(false);
  const [isMovingSelection, setIsMovingSelection] = useState(false);
  const [isResizingSelection, setIsResizingSelection] = useState(false);

  // clears any in-progress interactions or drafts, used when switching tools or cancelling actions
  const clearDraftInteraction = useCallback(() => {
    draftRef.current = null;
    marqueeRef.current = null;
    moveSelectionRef.current = null;
    panRef.current = null;
    resizeRef.current = null;
    eraserRef.current = null;
    setIsPanning(false);
    setIsMovingSelection(false);
    setIsResizingSelection(false);
  }, [draftRef, eraserRef, marqueeRef, moveSelectionRef, panRef, resizeRef]);

  const startDrawing = useCallback(
    (event) => {
      const screenPoint = getMousePos(event);
      const worldPoint = toWorldPoint(screenPoint);

      if (event.button === 1) {
        event.preventDefault();
        setIsPanning(true);
        panRef.current = {
          startScreen: screenPoint,
          startViewport: { ...viewportRef.current },
        };
        return;
      }

      if (event.button !== 0) {
        return;
      }

      if (activeTool === "eraser") {
        const eraseRadius = Math.max(3, (toolOptions.eraserSize || 12) / 2);
        const beforeDocument = cloneDocumentState(documentRef.current);
        const eraseIds = collectEraseIdsAtPoint(
          documentRef.current,
          worldPoint,
          eraseRadius,
        );

        if (eraseIds.length) {
          documentRef.current = removeEntities(documentRef.current, eraseIds);
        }

        eraserRef.current = {
          point: worldPoint,
          radius: eraseRadius,
          beforeDocument,
          hasChanged: eraseIds.length > 0,
          erasedIdSet: new Set(eraseIds),
        };
        scheduleRender();
        return;
      }

      if (activeTool === "select") {
        if (selectionRef.current.length === 1) {
          const selectedId = selectionRef.current[0];
          const selectedEntity = documentRef.current.entitiesById[selectedId];
          if (selectedEntity) {
            const bounds = getEntityBounds(selectedEntity);
            const handleRect = getResizeHandleRect(
              bounds,
              viewportRef.current.scale,
            );
            if (pointInRect(worldPoint, handleRect)) {
              setIsResizingSelection(true);
              resizeRef.current = {
                entityId: selectedId,
                startPoint: worldPoint,
                startBounds: bounds,
                beforeDocument: cloneDocumentState(documentRef.current),
                hasChanged: false,
              };
              return;
            }
          }
        }

        const hitId = hitSelectionTarget(documentRef.current, worldPoint);

        if (hitId) {
          if (!selectionRef.current.includes(hitId)) {
            selectionRef.current = [hitId];
            setSelectedEntityIds([hitId]);
          }

          setIsMovingSelection(true);
          moveSelectionRef.current = {
            ids: [...selectionRef.current],
            lastPoint: worldPoint,
            totalDx: 0,
            totalDy: 0,
            beforeDocument: cloneDocumentState(documentRef.current),
            hasChanged: false,
          };
        } else {
          selectionRef.current = [];
          setSelectedEntityIds([]);
          marqueeRef.current = createMarqueeDraft(worldPoint);
        }

        scheduleRender();
        return;
      }

      if (activeTool === "brush") {
        draftRef.current = createBrushDraft({
          point: worldPoint,
          color: brushColor,
          size: brushSize,
        });
      } else if (activeTool === "highlighter") {
        draftRef.current = createHighlighterDraft({
          point: worldPoint,
          color: brushColor,
          size: brushSize,
          opacity: toolOptions.highlighterOpacity / 100,
        });
      } else if (activeTool === "line") {
        draftRef.current = createLineDraft({
          point: worldPoint,
          color: brushColor,
          size: toolOptions.lineWidth,
          style: toolOptions.lineStyle,
          arrow: toolOptions.lineArrow,
        });
      } else if (activeTool === "shape") {
        draftRef.current = createShapeDraft({
          point: worldPoint,
          color: brushColor,
          size: toolOptions.shapeStrokeWidth,
          shapeType: toolOptions.shapeType,
        });
      } else if (activeTool === "text") {
        draftRef.current = {
          ...createTextEntity({
            point: worldPoint,
            color: brushColor,
            size: toolOptions.textSize,
            weight: toolOptions.textWeight,
            align: toolOptions.textAlign,
          }),
          kind: "text",
        };
      } else if (activeTool === "sticky") {
        draftRef.current = createStickyEntity({
          point: worldPoint,
          color: toolOptions.stickyColor,
          size: toolOptions.stickySize,
        });
      } else if (activeTool === "file") {
        draftRef.current = createFileEntity({
          point: worldPoint,
          action: toolOptions.fileAction,
        });
      }

      scheduleRender();
    },
    [
      activeTool,
      brushColor,
      brushSize,
      clampViewport,
      documentRef,
      draftRef,
      getMousePos,
      marqueeRef,
      moveSelectionRef,
      panRef,
      resizeRef,
      eraserRef,
      scheduleRender,
      selectionRef,
      setSelectedEntityIds,
      toWorldPoint,
      toolOptions,
      viewportRef,
    ],
  );

  const draw = useCallback(
    (event) => {
      const screenPoint = getMousePos(event);
      const worldPoint = toWorldPoint(screenPoint);

      if (panRef.current) {
        const deltaX = screenPoint.x - panRef.current.startScreen.x;
        const deltaY = screenPoint.y - panRef.current.startScreen.y;

        viewportRef.current = {
          ...clampViewport({
            ...viewportRef.current,
            x: panRef.current.startViewport.x + deltaX,
            y: panRef.current.startViewport.y + deltaY,
          }),
        };
        scheduleRender();
        return;
      }

      if (eraserRef.current) {
        const eraseRadius = Math.max(3, (toolOptions.eraserSize || 12) / 2);
        eraserRef.current.point = worldPoint;
        eraserRef.current.radius = eraseRadius;
        const eraseIds = collectEraseIdsAtPoint(
          documentRef.current,
          worldPoint,
          eraseRadius,
        ).filter((id) => !eraserRef.current.erasedIdSet.has(id));

        if (eraseIds.length) {
          eraseIds.forEach((id) => eraserRef.current.erasedIdSet.add(id));
          eraserRef.current.hasChanged = true;
          documentRef.current = removeEntities(documentRef.current, eraseIds);
          scheduleRender();
        }

        return;
      }

      if (resizeRef.current) {
        const dx = worldPoint.x - resizeRef.current.startPoint.x;
        const dy = worldPoint.y - resizeRef.current.startPoint.y;
        const nextBounds = {
          x: resizeRef.current.startBounds.x,
          y: resizeRef.current.startBounds.y,
          width: clampSize(resizeRef.current.startBounds.width + dx),
          height: clampSize(resizeRef.current.startBounds.height + dy),
        };

        documentRef.current = resizeEntity(
          documentRef.current,
          resizeRef.current.entityId,
          nextBounds,
        );
        if (dx || dy) {
          resizeRef.current.hasChanged = true;
        }

        scheduleRender();
        return;
      }

      if (moveSelectionRef.current) {
        const dx = worldPoint.x - moveSelectionRef.current.lastPoint.x;
        const dy = worldPoint.y - moveSelectionRef.current.lastPoint.y;

        moveSelectionRef.current.lastPoint = worldPoint;
        moveSelectionRef.current.totalDx += dx;
        moveSelectionRef.current.totalDy += dy;
        if (dx || dy) {
          moveSelectionRef.current.hasChanged = true;
        }

        documentRef.current = translateEntities(
          documentRef.current,
          moveSelectionRef.current.ids,
          dx,
          dy,
        );

        scheduleRender();
        return;
      }

      if (marqueeRef.current) {
        marqueeRef.current = updateMarqueeDraft(marqueeRef.current, worldPoint);
        scheduleRender();
        return;
      }

      if (!draftRef.current) {
        return;
      }

      if (draftRef.current.kind === "stroke") {
        draftRef.current =
          draftRef.current.mode === "highlighter"
            ? appendHighlighterPoint(draftRef.current, worldPoint)
            : appendBrushPoint(draftRef.current, worldPoint);
      } else if (draftRef.current.kind === "line") {
        draftRef.current = updateLineDraft(draftRef.current, worldPoint);
      } else if (draftRef.current.kind === "shape") {
        draftRef.current = updateShapeDraft(draftRef.current, worldPoint);
      } else if (
        draftRef.current.kind === "sticky" ||
        draftRef.current.kind === "file"
      ) {
        const rect = normalizeRect(
          { x: draftRef.current.x, y: draftRef.current.y },
          worldPoint,
        );
        draftRef.current = {
          ...draftRef.current,
          x: rect.x,
          y: rect.y,
          width: clampSize(rect.width),
          height: clampSize(rect.height),
        };
      } else if (draftRef.current.kind === "text") {
        draftRef.current = {
          ...draftRef.current,
          x: worldPoint.x,
          y: worldPoint.y + (draftRef.current.size || 18),
        };
      }

      scheduleRender();
    },
    [
      documentRef,
      draftRef,
      getMousePos,
      marqueeRef,
      moveSelectionRef,
      panRef,
      resizeRef,
      eraserRef,
      scheduleRender,
      toWorldPoint,
      toolOptions.eraserSize,
      viewportRef,
    ],
  );

  const stopDrawing = useCallback(() => {
    if (panRef.current) {
      panRef.current = null;
      setIsPanning(false);
      return;
    }

    if (resizeRef.current) {
      const { beforeDocument, hasChanged } = resizeRef.current;
      if (hasChanged) {
        commitDocument(documentRef.current, beforeDocument);
      }
      resizeRef.current = null;
      setIsResizingSelection(false);
      scheduleRender();
      return;
    }

    if (eraserRef.current) {
      const { beforeDocument, hasChanged } = eraserRef.current;
      if (hasChanged) {
        commitDocument(documentRef.current, beforeDocument);
      }
      eraserRef.current = null;
      scheduleRender();
      return;
    }

    if (moveSelectionRef.current) {
      const { beforeDocument, hasChanged } = moveSelectionRef.current;
      if (hasChanged) {
        commitDocument(documentRef.current, beforeDocument);
      }

      moveSelectionRef.current = null;
      setIsMovingSelection(false);
      scheduleRender();
      return;
    }

    if (marqueeRef.current) {
      const ids = resolveMarqueeSelection(
        documentRef.current,
        marqueeRef.current,
      );
      selectionRef.current = ids;
      setSelectedEntityIds(ids);
      marqueeRef.current = null;
      scheduleRender();
      return;
    }

    if (!draftRef.current) {
      return;
    }

    let committedEntity = null;

    if (draftRef.current.kind === "stroke") {
      committedEntity =
        draftRef.current.mode === "highlighter"
          ? finalizeHighlighterEntity(draftRef.current)
          : finalizeBrushEntity(draftRef.current);
    } else if (draftRef.current.kind === "line") {
      committedEntity = finalizeLineEntity(draftRef.current);
    } else if (draftRef.current.kind === "shape") {
      committedEntity = finalizeShapeEntity(draftRef.current);
    } else if (
      draftRef.current.kind === "text" ||
      draftRef.current.kind === "sticky" ||
      draftRef.current.kind === "file"
    ) {
      committedEntity =
        draftRef.current.kind === "text" || draftRef.current.kind === "sticky"
          ? promptForEntityText(draftRef.current, true)
          : draftRef.current;
    }

    if (committedEntity) {
      const nextDocument = addEntity(documentRef.current, committedEntity);
      commitDocument(nextDocument);
    }

    draftRef.current = null;
    scheduleRender();
  }, [
    commitDocument,
    documentRef,
    draftRef,
    marqueeRef,
    moveSelectionRef,
    panRef,
    promptForEntityText,
    resizeRef,
    eraserRef,
    scheduleRender,
    selectionRef,
    setSelectedEntityIds,
  ]);

  const handleCanvasDoubleClick = useCallback(
    (event) => {
      const worldPoint = toWorldPoint(getMousePos(event));
      const hitId = hitSelectionTarget(documentRef.current, worldPoint);
      if (!hitId) {
        return;
      }

      const entity = documentRef.current.entitiesById[hitId];
      if (!entity || (entity.kind !== "text" && entity.kind !== "sticky")) {
        return;
      }

      const beforeSnapshot = cloneDocumentState(documentRef.current);
      const updatedEntity = promptForEntityText(entity, false);
      if (updatedEntity.text === entity.text) {
        return;
      }

      const nextDocument = cloneDocumentState(documentRef.current);
      nextDocument.entitiesById[hitId] = updatedEntity;
      selectionRef.current = [hitId];
      setSelectedEntityIds([hitId]);
      commitDocument(nextDocument, beforeSnapshot);
    },
    [
      commitDocument,
      documentRef,
      getMousePos,
      promptForEntityText,
      selectionRef,
      setSelectedEntityIds,
      toWorldPoint,
    ],
  );

  return {
    isPanning,
    isMovingSelection,
    isResizingSelection,
    clearDraftInteraction,
    startDrawing,
    draw,
    stopDrawing,
    handleCanvasDoubleClick,
  };
};
