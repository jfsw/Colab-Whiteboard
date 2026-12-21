import { createEntityId } from "./createEntityId";

const FILE_LABEL_BY_ACTION = {
  Image: "Image",
  PDF: "PDF",
  Link: "Link",
};

export const createFileEntity = ({ point, action = "Image" }) => ({
  id: createEntityId("file"),
  kind: "file",
  x: point.x,
  y: point.y,
  width: 180,
  height: 64,
  label: FILE_LABEL_BY_ACTION[action] || "Attachment",
});
