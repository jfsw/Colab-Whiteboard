import { request } from "./httpClient";

// Wrapper for AI-assisted whiteboard endpoints.
export const aiService = {
  suggestActions: (payload) =>
    request("/ai/suggestions", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  summarizeBoard: (payload) =>
    request("/ai/summaries", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  generateContent: (payload) =>
    request("/ai/generate", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
};
