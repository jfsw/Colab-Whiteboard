import { request } from "./httpClient";

// Wrapper for AI-assisted whiteboard endpoints.
export const aiService = {
  suggestActions: (payload) =>
    request("/api/ai/suggestions", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  summarizeBoard: (payload) =>
    request("/api/ai/summaries", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  generateContent: (payload) =>
    request("/api/ai/generate", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
};
