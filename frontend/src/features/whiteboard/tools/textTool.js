import { createEntityId } from "./createEntityId";

export const createTextEntity = ({
  point,
  color,
  size = 18,
  weight = "regular",
  align = "left",
}) => ({
  id: createEntityId("text"),
  kind: "text",
  x: point.x,
  y: point.y + size,
  text: "Text",
  size,
  weight,
  align,
  color,
});
