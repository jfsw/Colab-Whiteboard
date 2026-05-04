import cors from "cors";
import express from "express";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";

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

const boardCreateSchema = z.object({
  name: z.string().trim().min(1, "Board name is required"),
  owner: z.string().optional(),
  content: z.unknown().optional(),
});

const boardUpdateSchema = z
  .object({
    name: z.string().trim().min(1, "Board name cannot be empty").optional(),
    owner: z.string().optional(),
    content: z.unknown().optional(),
  })
  .refine(
    (value) =>
      value.name !== undefined ||
      value.owner !== undefined ||
      value.content !== undefined,
    { message: "At least one field is required to update board" },
  );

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
app.use(express.json({ limit: "1mb" }));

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
  const parsedBody = boardCreateSchema.safeParse(req.body ?? {});
  if (!parsedBody.success) {
    res.status(400).json({ message: parsedBody.error.issues[0]?.message });
    return;
  }

  const payload = parsedBody.data;

  const newBoard = {
    id: createBoardId(),
    name: payload.name,
    owner: payload.owner?.trim() || "unknown",
    updatedAt: new Date().toISOString(),
    content: normalizeContent(payload.content),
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

  const parsedBody = boardUpdateSchema.safeParse(req.body ?? {});
  if (!parsedBody.success) {
    res.status(400).json({ message: parsedBody.error.issues[0]?.message });
    return;
  }
  const payload = parsedBody.data;

  // Update only the fields provided in the request body, and always update the timestamp.
  const currentBoard = boardStore[boardIndex];
  const updatedBoard = {
    ...currentBoard,
    ...(payload.name ? { name: payload.name } : {}),
    ...(payload.owner ? { owner: payload.owner } : {}),
    ...(payload.content !== undefined
      ? { content: normalizeContent(payload.content) }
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
app.post("/api/ai/suggestions", (req, res) => {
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

app.post("/api/ai/summaries", (req, res) => {
  res.json({
    data: {
      summary:
        "This board captures a working draft. Convert it into a concise summary and list the follow-up actions.",
      input: req.body ?? null,
    },
  });
});

app.post("/api/ai/generate", (req, res) => {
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
