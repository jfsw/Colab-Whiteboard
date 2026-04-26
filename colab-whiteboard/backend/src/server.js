import cors from "cors";
import express from "express";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { boards } from "./mock/boards.js";

const app = express();
const port = process.env.PORT || 4000;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const dataDirectory = path.resolve(__dirname, "../data");
const boardStoreFilePath = path.join(dataDirectory, "boards.json");

const createEmptyDocumentState = () => ({
  entitiesById: {},
  order: [],
});

const createEmptyContent = () => ({
  documentState: createEmptyDocumentState(),
});

const normalizeContent = (content) => {
  if (!content || typeof content !== "object") {
    return createEmptyContent();
  }

  const documentState = content.documentState;
  if (!documentState || typeof documentState !== "object") {
    return createEmptyContent();
  }

  return {
    documentState: {
      entitiesById:
        documentState.entitiesById &&
        typeof documentState.entitiesById === "object"
          ? documentState.entitiesById
          : {},
      order: Array.isArray(documentState.order)
        ? documentState.order.filter((id) => typeof id === "string")
        : [],
    },
  };
};

const normalizeBoard = (board) => ({
  ...board,
  content: normalizeContent(board?.content),
});

const normalizeBoardStore = (items) =>
  Array.isArray(items) ? items.map((board) => normalizeBoard(board)) : [];

const persistBoardStore = async (boardStore) => {
  await mkdir(dataDirectory, { recursive: true });
  await writeFile(
    boardStoreFilePath,
    `${JSON.stringify(boardStore, null, 2)}\n`,
  );
};

const loadBoardStore = async () => {
  try {
    const rawFile = await readFile(boardStoreFilePath, "utf8");
    const parsed = JSON.parse(rawFile);
    const normalized = normalizeBoardStore(parsed);

    if (normalized.length) {
      return normalized;
    }
  } catch (error) {
    if (!error || error.code !== "ENOENT") {
      console.warn("Falling back to seed boards:", error?.message || error);
    }
  }

  const seededBoards = normalizeBoardStore(
    boards.map((board) => ({ ...board })),
  );
  await persistBoardStore(seededBoards);
  return seededBoards;
};

const boardStore = await loadBoardStore();

// Generate unique IDs for new boards by incrementing the highest existing
let nextBoardNumericId =
  boardStore.reduce((highestId, board) => {
    const match = /^board-(\d+)$/.exec(board.id);
    if (!match) {
      return highestId;
    }

    return Math.max(highestId, Number(match[1]));
  }, 0) + 1;

const createBoardId = () => {
  const nextId = `board-${nextBoardNumericId}`;
  nextBoardNumericId += 1;
  return nextId;
};

app.use(cors());
app.use(express.json());

app.get("/api/health", (_req, res) => {
  res.json({ status: "ok", service: "colab-whiteboard-backend" });
});

app.get("/api/boards", (_req, res) => {
  res.json({ data: boardStore });
});

// Retrieve a single board by ID, or return 404 if not found.
app.get("/api/boards/:id", (req, res) => {
  const board = boardStore.find((item) => item.id === req.params.id);

  if (!board) {
    res.status(404).json({ message: "Board not found" });
    return;
  }

  res.json({ data: board });
});

// Create a new board with a unique ID and return it in the response.
app.post("/api/boards", async (req, res) => {
  const name = req.body?.name?.trim();

  if (!name) {
    res.status(400).json({ message: "Board name is required" });
    return;
  }

  const newBoard = {
    id: createBoardId(),
    name,
    owner: req.body?.owner || "unknown",
    updatedAt: new Date().toISOString(),
    content: normalizeContent(req.body?.content),
  };

  boardStore.unshift(newBoard);
  try {
    await persistBoardStore(boardStore);
    res.status(201).json({ data: newBoard });
  } catch (error) {
    console.error("Failed to persist new board:", error);
    res.status(500).json({ message: "Failed to save board" });
  }
});

// Update an existing board's name and/or owner, or return 404 if not found.
app.put("/api/boards/:id", async (req, res) => {
  const boardIndex = boardStore.findIndex((item) => item.id === req.params.id);
  if (boardIndex === -1) {
    res.status(404).json({ message: "Board not found" });
    return;
  }

  // Validate that the new name is not empty if provided in the request body.
  const nextName = req.body?.name?.trim();
  if (nextName !== undefined && !nextName) {
    res.status(400).json({ message: "Board name cannot be empty" });
    return;
  }

  // Update only the fields provided in the request body, and always update the timestamp.
  const currentBoard = boardStore[boardIndex];
  const updatedBoard = {
    ...currentBoard,
    ...(nextName ? { name: nextName } : {}),
    ...(req.body?.owner ? { owner: req.body.owner } : {}),
    ...(req.body?.content
      ? { content: normalizeContent(req.body.content) }
      : {}),
    updatedAt: new Date().toISOString(),
  };

  boardStore[boardIndex] = updatedBoard;
  try {
    await persistBoardStore(boardStore);
    res.json({ data: updatedBoard });
  } catch (error) {
    console.error("Failed to persist updated board:", error);
    res.status(500).json({ message: "Failed to save board" });
  }
});

app.delete("/api/boards/:id", async (req, res) => {
  const boardIndex = boardStore.findIndex((item) => item.id === req.params.id);
  if (boardIndex === -1) {
    res.status(404).json({ message: "Board not found" });
    return;
  }

  boardStore.splice(boardIndex, 1);
  try {
    await persistBoardStore(boardStore);
    res.status(204).send();
  } catch (error) {
    console.error("Failed to persist deleted board:", error);
    res.status(500).json({ message: "Failed to save board" });
  }
});

// Mock AI endpoints return placeholder data for UI integration.
app.post("/ai/suggestions", (req, res) => {
  res.json({
    data: {
      suggestions: [
        "Group related ideas into sections",
        "Turn the rough sketch into an action list",
        "Add owners and next steps",
      ],
      input: req.body ?? null,
    },
  });
});

app.post("/ai/summaries", (req, res) => {
  res.json({
    data: {
      summary:
        "This board captures a working draft. Convert it into a concise summary and list the follow-up actions.",
      input: req.body ?? null,
    },
  });
});

app.post("/ai/generate", (req, res) => {
  res.json({
    data: {
      content:
        "Draft content generated by the mock backend. Replace this with a real AI integration when available.",
      input: req.body ?? null,
    },
  });
});

app.listen(port, () => {
  console.log(`Mock backend running on http://localhost:${port}`);
});
