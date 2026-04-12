import { request } from "./httpClient";

const BOARDS_BASE = "/api/boards";

// Typed wrapper for board-related backend endpoints.
export const boardsService = {
  list: () => request(BOARDS_BASE),
  getById: (boardId) => request(`${BOARDS_BASE}/${boardId}`),
  create: (payload) =>
    request(BOARDS_BASE, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  update: (boardId, payload) =>
    request(`${BOARDS_BASE}/${boardId}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    }),
  remove: (boardId) =>
    request(`${BOARDS_BASE}/${boardId}`, {
      method: "DELETE",
    }),
};
