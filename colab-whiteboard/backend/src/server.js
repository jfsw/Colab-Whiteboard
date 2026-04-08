import cors from "cors";
import express from "express";

import { boards } from "./mock/boards.js";

const app = express();
const port = process.env.PORT || 4000;

app.use(cors());
app.use(express.json());

app.get("/api/health", (_req, res) => {
  res.json({ status: "ok", service: "colab-whiteboard-backend" });
});

app.get("/api/boards", (_req, res) => {
  res.json({ data: boards });
});

app.get("/api/boards/:id", (req, res) => {
  const board = boards.find((item) => item.id === req.params.id);

  if (!board) {
    res.status(404).json({ message: "Board not found" });
    return;
  }

  res.json({ data: board });
});

app.post("/api/boards", (req, res) => {
  const name = req.body?.name?.trim();

  if (!name) {
    res.status(400).json({ message: "Board name is required" });
    return;
  }

  const newBoard = {
    id: `board-${boards.length + 1}`,
    name,
    owner: req.body?.owner || "unknown",
    updatedAt: new Date().toISOString(),
  };

  boards.unshift(newBoard);
  res.status(201).json({ data: newBoard });
});

app.listen(port, () => {
  console.log(`Mock backend running on http://localhost:${port}`);
});
