import { request } from "./httpClient";

// Typed wrapper for board-related backend endpoints.
export const boardsService = {
  list: () => request("/boards"),
  getById: (boardId) => request(`/boards/${boardId}`),
  create: (payload) =>
    request("/boards", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  update: (boardId, payload) =>
    request(`/boards/${boardId}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    }),
  remove: (boardId) =>
    request(`/boards/${boardId}`, {
      method: "DELETE",
    }),
};
