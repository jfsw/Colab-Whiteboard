const clonePoint = (point) => ({ x: point.x, y: point.y });

const cloneStroke = (stroke) => ({
  ...stroke,
  points: stroke.points.map(clonePoint),
});

const translateStroke = (stroke, dx, dy) => ({
  ...stroke,
  points: stroke.points.map((point) => ({
    x: point.x + dx,
    y: point.y + dy,
  })),
});

// Applies a single document command and returns the next immutable state.
export const applyDocumentCommand = (documentState, command) => {
  switch (command.type) {
    case "stroke.add": {
      const stroke = cloneStroke(command.stroke);

      return {
        ...documentState,
        strokesById: {
          ...documentState.strokesById,
          [stroke.id]: stroke,
        },
        strokeOrder: [...documentState.strokeOrder, stroke.id],
      };
    }

    case "stroke.remove": {
      const { strokeId } = command;
      if (!documentState.strokesById[strokeId]) {
        return documentState;
      }

      const nextStrokesById = { ...documentState.strokesById };
      delete nextStrokesById[strokeId];

      return {
        ...documentState,
        strokesById: nextStrokesById,
        strokeOrder: documentState.strokeOrder.filter((id) => id !== strokeId),
      };
    }

    case "stroke.translate": {
      const { strokeIds, dx, dy } = command;
      if (!strokeIds?.length || (!dx && !dy)) {
        return documentState;
      }

      const nextStrokesById = { ...documentState.strokesById };

      strokeIds.forEach((strokeId) => {
        const stroke = nextStrokesById[strokeId];
        if (!stroke) {
          return;
        }

        nextStrokesById[strokeId] = translateStroke(stroke, dx, dy);
      });

      return {
        ...documentState,
        strokesById: nextStrokesById,
      };
    }

    default:
      return documentState;
  }
};

export const createAddStrokeCommand = (stroke) => ({
  type: "stroke.add",
  stroke: cloneStroke(stroke),
});

export const createRemoveStrokeCommand = (strokeId) => ({
  type: "stroke.remove",
  strokeId,
});

export const createTranslateStrokesCommand = ({ strokeIds, dx, dy }) => ({
  type: "stroke.translate",
  strokeIds,
  dx,
  dy,
});

// Inverse commands power undo/redo while keeping command payloads explicit.
export const invertCommand = (command) => {
  switch (command.type) {
    case "stroke.add":
      return createRemoveStrokeCommand(command.stroke.id);
    case "stroke.remove":
      return command.deletedStroke
        ? createAddStrokeCommand(command.deletedStroke)
        : null;
    case "stroke.translate":
      return createTranslateStrokesCommand({
        strokeIds: command.strokeIds,
        dx: -command.dx,
        dy: -command.dy,
      });
    default:
      return null;
  }
};
