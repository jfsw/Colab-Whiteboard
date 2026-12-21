import { request } from "./httpClient";

// Thin API wrapper for board metadata and saved whiteboard content.
export const boardsService = {
  list: async () => request("/api/boards"),

  getById: async (boardId) =>
    request(`/api/boards/${encodeURIComponent(boardId)}`),

  create: async (payload = {}) =>
    request("/api/boards", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  duplicate: async (boardId) =>
    request(`/api/boards/${encodeURIComponent(boardId)}/duplicate`, {
      method: "POST",
    }),

  share: async (boardId, payload) =>
    request(`/api/boards/${encodeURIComponent(boardId)}/share`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  createShareLink: async (boardId) =>
    request(`/api/boards/${encodeURIComponent(boardId)}/share-link`, {
      method: "POST",
    }),

  acceptShareLink: async (token) =>
    request(`/api/boards/share/${encodeURIComponent(token)}`),

  update: async (boardId, payload = {}) =>
    request(`/api/boards/${encodeURIComponent(boardId)}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    }),

  remove: async (boardId) =>
    request(`/api/boards/${encodeURIComponent(boardId)}`, {
      method: "DELETE",
    }),
};
