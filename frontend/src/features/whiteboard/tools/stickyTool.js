import { createEntityId } from "./createEntityId";

const STICKY_DIMENSIONS = {
  S: { width: 140, height: 100 },
  M: { width: 180, height: 120 },
  L: { width: 240, height: 160 },
};

export const createStickyEntity = ({
  point,
  color = "#ffd966",
  size = "M",
}) => {
  const dimensions = STICKY_DIMENSIONS[size] || STICKY_DIMENSIONS.M;
  return {
    id: createEntityId("sticky"),
    kind: "sticky",
    x: point.x,
    y: point.y,
    width: dimensions.width,
    height: dimensions.height,
    color,
    stickySize: size,
    text: "Sticky note",
  };
};
