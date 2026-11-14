import cors from "cors";
import express from "express";
import { createServer } from "node:http";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import { WebSocketServer } from "ws";

import { boards } from "./mock/boards.js";

const app = express();
const httpServer = createServer(app);
const port = process.env.PORT || 4000;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const dataDirectory = path.resolve(__dirname, "../data");
const boardStoreFilePath = path.join(dataDirectory, "boards.json");
const authStoreFilePath = path.join(dataDirectory, "auth.json");
const scrypt = promisify(scryptCallback);

const createEmptyDocumentState = () => ({
  entitiesById: {},
  order: [],
});

const createEmptyContent = () => ({
  documentState: createEmptyDocumentState(),
});

const boardCreateSchema = z.object({
  name: z.string().trim().min(1, "Board name is required"),
  visibility: z.enum(["private", "public"]).default("private"),
  width: z.number().int().min(320).max(10000).default(1600),
  height: z.number().int().min(240).max(10000).default(900),
  content: z.unknown().optional(),
});

const boardUpdateSchema = z
  .object({
    name: z.string().trim().min(1, "Board name cannot be empty").optional(),
    visibility: z.enum(["private", "public"]).optional(),
    width: z.number().int().min(320).max(10000).optional(),
    height: z.number().int().min(240).max(10000).optional(),
    content: z.unknown().optional(),
  })
  .refine(
    (value) =>
      value.name !== undefined ||
      value.visibility !== undefined ||
      value.width !== undefined ||
      value.height !== undefined ||
      value.content !== undefined,
    { message: "At least one field is required to update board" },
  );

const shareBoardSchema = z.object({
  email: z.string().trim().email("Enter a valid collaborator email"),
  role: z.enum(["viewer", "editor"]).default("viewer"),
});

const registerSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(80),
  email: z.string().trim().email("Enter a valid email address"),
  password: z.string().min(8, "Password must be at least 8 characters"),
});

const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
  password: z.string().min(1, "Password is required"),
});

const resetRequestSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
});

const profileUpdateSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(80),
});

const passwordChangeSchema = z.object({
  currentPassword: z.string().min(1, "Current password is required"),
  newPassword: z.string().min(8, "New password must be at least 8 characters"),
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
  width: Number.isInteger(board?.width) ? board.width : 1600,
  height: Number.isInteger(board?.height) ? board.height : 900,
  visibility:
    board?.visibility === "public" ||
    (!board?.ownerId && board?.visibility === undefined)
      ? "public"
      : "private",
  ownerId: board?.ownerId || "",
  collaborators: Array.isArray(board?.collaborators)
    ? board.collaborators
    : [],
  shareToken: board?.shareToken || randomBytes(18).toString("hex"),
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

    if (Array.isArray(parsed)) {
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

const authStoreSchema = {
  users: [],
  sessions: {},
  resetTokens: {},
};

const persistAuthStore = async (store) => {
  await mkdir(dataDirectory, { recursive: true });
  await writeFile(authStoreFilePath, `${JSON.stringify(store, null, 2)}\n`);
};

const loadAuthStore = async () => {
  try {
    const rawFile = await readFile(authStoreFilePath, "utf8");
    const parsed = JSON.parse(rawFile);

    return {
      users: Array.isArray(parsed?.users) ? parsed.users : [],
      sessions:
        parsed?.sessions && typeof parsed.sessions === "object"
          ? parsed.sessions
          : {},
      resetTokens:
        parsed?.resetTokens && typeof parsed.resetTokens === "object"
          ? parsed.resetTokens
          : {},
    };
  } catch (error) {
    if (!error || error.code !== "ENOENT") {
      console.warn("Falling back to an empty auth store:", error?.message || error);
    }

    await persistAuthStore(authStoreSchema);
    return {
      users: [],
      sessions: {},
      resetTokens: {},
    };
  }
};

const authStore = await loadAuthStore();
const collaborationRooms = new Map();
const boardRevisions = new Map();

const normalizeEmail = (email) => email.trim().toLowerCase();

const createPasswordHash = async (password) => {
  const salt = randomBytes(16).toString("hex");
  const derivedKey = await scrypt(password, salt, 64);
  return `${salt}:${Buffer.from(derivedKey).toString("hex")}`;
};

const verifyPassword = async (password, storedHash) => {
  const [salt, storedKey] = String(storedHash).split(":");
  if (!salt || !storedKey) {
    return false;
  }

  const derivedKey = Buffer.from(await scrypt(password, salt, 64));
  const expectedKey = Buffer.from(storedKey, "hex");
  return (
    derivedKey.length === expectedKey.length &&
    timingSafeEqual(derivedKey, expectedKey)
  );
};

const createSession = (userId) => {
  const token = randomBytes(32).toString("hex");
  authStore.sessions[token] = {
    userId,
    createdAt: new Date().toISOString(),
  };
  return token;
};

const getPublicUser = (user) => ({
  id: user.id,
  name: user.name,
  email: user.email,
});

const getAuthenticatedUser = (req) => {
  const authorization = req.get("authorization") || "";
  const token = authorization.startsWith("Bearer ")
    ? authorization.slice(7).trim()
    : "";
  const session = token ? authStore.sessions[token] : null;
  const user = session
    ? authStore.users.find((item) => item.id === session.userId)
    : null;

  return user ? { token, user } : null;
};

const requireAuthentication = (req, res, next) => {
  const authenticated = getAuthenticatedUser(req);
  if (!authenticated) {
    res.status(401).json({ message: "Authentication required" });
    return;
  }

  req.authenticatedUser = authenticated.user;
  req.authToken = authenticated.token;
  next();
};

const isBoardOwner = (board, user) =>
  board.ownerId
    ? board.ownerId === user.id
    : board.owner === user.name;

const getBoardRole = (board, user) => {
  if (isBoardOwner(board, user)) {
    return "owner";
  }

  const collaborator = board.collaborators.find(
    (entry) => entry.userId === user.id,
  );
  if (collaborator) {
    return collaborator.role;
  }

  if (board.visibility === "public") {
    return "viewer";
  }

  return null;
};

const requireBoardAccess = (req, res, next) => {
  const board = boardStore.find((item) => item.id === req.params.id);
  if (!board) {
    res.status(404).json({ message: "Board not found" });
    return;
  }

  const role = getBoardRole(board, req.authenticatedUser);
  if (!role) {
    res.status(403).json({ message: "You do not have access to this board" });
    return;
  }

  req.board = board;
  req.boardRole = role;
  next();
};

const requireBoardEditor = (req, res, next) => {
  if (!["owner", "editor"].includes(req.boardRole)) {
    res.status(403).json({ message: "Editor access is required" });
    return;
  }
  next();
};

const getPublicBoard = (board, user) => ({
  ...board,
  ownerId: undefined,
  shareToken: undefined,
  role: getBoardRole(board, user),
});

const getWebSocketUser = (token) => {
  const session = token ? authStore.sessions[token] : null;
  return session
    ? authStore.users.find((item) => item.id === session.userId)
    : null;
};

const getCollaborationRoom = (boardId) => {
  if (!collaborationRooms.has(boardId)) {
    collaborationRooms.set(boardId, new Set());
  }
  return collaborationRooms.get(boardId);
};

const broadcastToRoom = (boardId, message, excludedSocket = null) => {
  const room = collaborationRooms.get(boardId);
  if (!room) {
    return;
  }

  const serializedMessage = JSON.stringify(message);
  room.forEach((client) => {
    if (client !== excludedSocket && client.readyState === 1) {
      client.send(serializedMessage);
    }
  });
};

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

app.post("/api/auth/register", async (req, res) => {
  const parsedBody = registerSchema.safeParse(req.body ?? {});
  if (!parsedBody.success) {
    res.status(400).json({ message: parsedBody.error.issues[0]?.message });
    return;
  }

  const payload = parsedBody.data;
  const email = normalizeEmail(payload.email);
  if (authStore.users.some((user) => user.email === email)) {
    res.status(409).json({ message: "An account with that email already exists" });
    return;
  }

  const user = {
    id: `user-${randomBytes(8).toString("hex")}`,
    name: payload.name.trim(),
    email,
    passwordHash: await createPasswordHash(payload.password),
    createdAt: new Date().toISOString(),
  };
  const token = createSession(user.id);
  authStore.users.push(user);

  try {
    await persistAuthStore(authStore);
    res.status(201).json({ data: { user: getPublicUser(user), token } });
  } catch (error) {
    delete authStore.sessions[token];
    authStore.users.pop();
    console.error("Failed to persist registered user:", error);
    res.status(500).json({ message: "Failed to create account" });
  }
});

app.post("/api/auth/login", async (req, res) => {
  const parsedBody = loginSchema.safeParse(req.body ?? {});
  if (!parsedBody.success) {
    res.status(400).json({ message: parsedBody.error.issues[0]?.message });
    return;
  }

  const user = authStore.users.find(
    (item) => item.email === normalizeEmail(parsedBody.data.email),
  );
  if (!user || !(await verifyPassword(parsedBody.data.password, user.passwordHash))) {
    res.status(401).json({ message: "Invalid email or password" });
    return;
  }

  const token = createSession(user.id);
  try {
    await persistAuthStore(authStore);
    res.json({ data: { user: getPublicUser(user), token } });
  } catch (error) {
    delete authStore.sessions[token];
    console.error("Failed to persist login session:", error);
    res.status(500).json({ message: "Failed to start session" });
  }
});

app.get("/api/auth/me", requireAuthentication, (req, res) => {
  res.json({ data: { user: getPublicUser(req.authenticatedUser) } });
});

app.patch("/api/auth/me", requireAuthentication, async (req, res) => {
  const parsedBody = profileUpdateSchema.safeParse(req.body ?? {});
  if (!parsedBody.success) {
    res.status(400).json({ message: parsedBody.error.issues[0]?.message });
    return;
  }

  req.authenticatedUser.name = parsedBody.data.name;
  try {
    await persistAuthStore(authStore);
    res.json({ data: { user: getPublicUser(req.authenticatedUser) } });
  } catch (error) {
    console.error("Failed to update profile:", error);
    res.status(500).json({ message: "Failed to update profile" });
  }
});

app.delete("/api/auth/me", requireAuthentication, async (req, res) => {
  const userId = req.authenticatedUser.id;
  const userIndex = authStore.users.findIndex((user) => user.id === userId);

  if (userIndex === -1) {
    res.status(404).json({ message: "Account not found" });
    return;
  }

  authStore.users.splice(userIndex, 1);
  Object.entries(authStore.sessions).forEach(([token, session]) => {
    if (session.userId === userId) {
      delete authStore.sessions[token];
    }
  });
  Object.entries(authStore.resetTokens).forEach(([token, resetToken]) => {
    if (resetToken.userId === userId) {
      delete authStore.resetTokens[token];
    }
  });

  for (let index = boardStore.length - 1; index >= 0; index -= 1) {
    const board = boardStore[index];
    if (board.ownerId === userId) {
      boardStore.splice(index, 1);
      collaborationRooms.delete(board.id);
      boardRevisions.delete(board.id);
      continue;
    }

    board.collaborators = board.collaborators.filter(
      (collaborator) => collaborator.userId !== userId,
    );
  }

  try {
    await Promise.all([persistAuthStore(authStore), persistBoardStore(boardStore)]);
    res.status(204).send();
  } catch (error) {
    console.error("Failed to delete account:", error);
    res.status(500).json({ message: "Failed to delete account" });
  }
});

app.post(
  "/api/auth/change-password",
  requireAuthentication,
  async (req, res) => {
    const parsedBody = passwordChangeSchema.safeParse(req.body ?? {});
    if (!parsedBody.success) {
      res.status(400).json({ message: parsedBody.error.issues[0]?.message });
      return;
    }

    const { currentPassword, newPassword } = parsedBody.data;
    if (!(await verifyPassword(currentPassword, req.authenticatedUser.passwordHash))) {
      res.status(400).json({ message: "Current password is incorrect" });
      return;
    }

    req.authenticatedUser.passwordHash = await createPasswordHash(newPassword);
    try {
      await persistAuthStore(authStore);
      res.status(204).send();
    } catch (error) {
      console.error("Failed to change password:", error);
      res.status(500).json({ message: "Failed to change password" });
    }
  },
);

app.post("/api/auth/logout", requireAuthentication, async (req, res) => {
  delete authStore.sessions[req.authToken];
  await persistAuthStore(authStore);
  res.status(204).send();
});

app.post("/api/auth/password-reset", async (req, res) => {
  const parsedBody = resetRequestSchema.safeParse(req.body ?? {});
  if (!parsedBody.success) {
    res.status(400).json({ message: parsedBody.error.issues[0]?.message });
    return;
  }

  const email = normalizeEmail(parsedBody.data.email);
  const user = authStore.users.find((item) => item.email === email);
  if (user) {
    const token = randomBytes(24).toString("hex");
    authStore.resetTokens[token] = {
      userId: user.id,
      expiresAt: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
    };
    await persistAuthStore(authStore);
  }

  res.json({
    data: {
      message:
        "If an account exists for that email, password reset instructions have been sent.",
    },
  });
});

app.post("/api/auth/social/:provider", (_req, res) => {
  res.status(501).json({
    message:
      "Social sign-in is not configured. Add OAuth credentials before enabling this provider.",
  });
});

app.get("/api/boards", requireAuthentication, (req, res) => {
  const accessibleBoards = boardStore
    .filter((board) => getBoardRole(board, req.authenticatedUser))
    .map((board) => getPublicBoard(board, req.authenticatedUser));
  res.json({ data: accessibleBoards });
});

// Retrieve a single board by ID, or return 404 if not found.
app.get(
  "/api/boards/:id",
  requireAuthentication,
  requireBoardAccess,
  (req, res) => {
    res.json({ data: getPublicBoard(req.board, req.authenticatedUser) });
  },
);

app.post(
  "/api/boards/:id/share",
  requireAuthentication,
  requireBoardAccess,
  async (req, res) => {
    if (req.boardRole !== "owner") {
      res.status(403).json({ message: "Only the owner can manage sharing" });
      return;
    }

    const parsedBody = shareBoardSchema.safeParse(req.body ?? {});
    if (!parsedBody.success) {
      res.status(400).json({ message: parsedBody.error.issues[0]?.message });
      return;
    }

    const user = authStore.users.find(
      (item) => item.email === normalizeEmail(parsedBody.data.email),
    );

    app.post(
      "/api/boards/:id/share-link",
      requireAuthentication,
      requireBoardAccess,
      async (req, res) => {
        if (req.boardRole !== "owner") {
          res.status(403).json({ message: "Only the owner can create share links" });
          return;
        }

        if (!req.board.shareToken) {
          req.board.shareToken = randomBytes(18).toString("hex");
        }
        await persistBoardStore(boardStore);
        res.json({
          data: {
            token: req.board.shareToken,
            path: `/share/${req.board.shareToken}`,
          },
        });
      },
    );
    if (!user) {
      res.status(404).json({ message: "No account exists for that email" });
      return;
    }

    req.board.collaborators = [
      ...req.board.collaborators.filter((entry) => entry.userId !== user.id),
      { userId: user.id, name: user.name, email: user.email, role: parsedBody.data.role },
    ];
    await persistBoardStore(boardStore);
    res.json({ data: getPublicBoard(req.board, req.authenticatedUser) });
  },
);

app.delete(
  "/api/boards/:id/share/:userId",
  requireAuthentication,
  requireBoardAccess,
  async (req, res) => {
    if (req.boardRole !== "owner") {
      res.status(403).json({ message: "Only the owner can manage sharing" });
      return;
    }

    req.board.collaborators = req.board.collaborators.filter(
      (entry) => entry.userId !== req.params.userId,
    );
    await persistBoardStore(boardStore);
    res.status(204).send();
  },
);

app.post(
  "/api/boards/:id/duplicate",
  requireAuthentication,
  requireBoardAccess,
  async (req, res) => {
    const duplicate = normalizeBoard({
      id: createBoardId(),
      name: `${req.board.name} copy`,
      owner: req.authenticatedUser.name,
      ownerId: req.authenticatedUser.id,
      visibility: "private",
      width: req.board.width,
      height: req.board.height,
      collaborators: [],
      content: req.board.content,
      updatedAt: new Date().toISOString(),
    });
    boardStore.unshift(duplicate);
    await persistBoardStore(boardStore);
    res.status(201).json({
      data: getPublicBoard(duplicate, req.authenticatedUser),
    });
  },
);

app.get("/api/boards/share/:token", requireAuthentication, (req, res) => {
  const board = boardStore.find((item) => item.shareToken === req.params.token);
  if (!board) {
    res.status(404).json({ message: "Share link is invalid or expired" });
    return;
  }

  board.collaborators = [
    ...board.collaborators.filter(
      (entry) => entry.userId !== req.authenticatedUser.id,
    ),
    {
      userId: req.authenticatedUser.id,
      name: req.authenticatedUser.name,
      email: req.authenticatedUser.email,
      role: "viewer",
    },
  ];
  persistBoardStore(boardStore)
    .then(() =>
      res.json({ data: getPublicBoard(board, req.authenticatedUser) }),
    )
    .catch(() =>
      res.status(500).json({ message: "Failed to accept share link" }),
    );
});

// Create a new board with a unique ID and return it in the response.
app.post("/api/boards", requireAuthentication, async (req, res) => {
  const parsedBody = boardCreateSchema.safeParse(req.body ?? {});
  if (!parsedBody.success) {
    res.status(400).json({ message: parsedBody.error.issues[0]?.message });
    return;
  }

  const payload = parsedBody.data;

  const newBoard = {
    id: createBoardId(),
    name: payload.name,
    owner: req.authenticatedUser.name,
    ownerId: req.authenticatedUser.id,
    visibility: payload.visibility,
    width: payload.width,
    height: payload.height,
    collaborators: [],
    updatedAt: new Date().toISOString(),
    content: normalizeContent(payload.content),
  };

  boardStore.unshift(newBoard);
  try {
    await persistBoardStore(boardStore);
    res
      .status(201)
      .json({ data: getPublicBoard(newBoard, req.authenticatedUser) });
  } catch (error) {
    console.error("Failed to persist new board:", error);
    res.status(500).json({ message: "Failed to save board" });
  }
});

// Update an existing board's name and/or owner, or return 404 if not found.
app.put(
  "/api/boards/:id",
  requireAuthentication,
  requireBoardAccess,
  requireBoardEditor,
  async (req, res) => {
  const boardIndex = boardStore.findIndex((item) => item.id === req.params.id);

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
    ...(payload.visibility ? { visibility: payload.visibility } : {}),
    ...(payload.width !== undefined ? { width: payload.width } : {}),
    ...(payload.height !== undefined ? { height: payload.height } : {}),
    ...(payload.content !== undefined
      ? { content: normalizeContent(payload.content) }
      : {}),
    updatedAt: new Date().toISOString(),
  };

  boardStore[boardIndex] = updatedBoard;
  try {
    await persistBoardStore(boardStore);
    res.json({
      data: getPublicBoard(updatedBoard, req.authenticatedUser),
    });
  } catch (error) {
    console.error("Failed to persist updated board:", error);
    res.status(500).json({ message: "Failed to save board" });
  }
  },
);

app.delete(
  "/api/boards/:id",
  requireAuthentication,
  requireBoardAccess,
  async (req, res) => {
  if (req.boardRole !== "owner") {
    res.status(403).json({ message: "Only the owner can delete this board" });
    return;
  }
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
  },
);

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

const webSocketServer = new WebSocketServer({ noServer: true });

httpServer.on("upgrade", (request, socket, head) => {
  const requestUrl = new URL(request.url, `http://${request.headers.host}`);
  if (requestUrl.pathname !== "/collaboration") {
    socket.destroy();
    return;
  }

  const boardId = requestUrl.searchParams.get("boardId") || "";
  const token = requestUrl.searchParams.get("token") || "";
  const user = getWebSocketUser(token);
  const board = boardStore.find((item) => item.id === boardId);
  const role = board ? getBoardRole(board, user) : null;

  if (!user || !board || !role) {
    socket.destroy();
    return;
  }

  webSocketServer.handleUpgrade(request, socket, head, (client) => {
    client.boardId = boardId;
    client.user = user;
    client.userId = user.id;
    client.role = role;
    webSocketServer.emit("connection", client, request);
  });
});

webSocketServer.on("connection", (client) => {
  const { boardId, user } = client;
  const room = getCollaborationRoom(boardId);
  room.add(client);
  const board = boardStore.find((item) => item.id === boardId);
  const revision = boardRevisions.get(boardId) || 0;

  client.send(
    JSON.stringify({
      type: "snapshot",
      revision,
      documentState: board.content.documentState,
    }),
  );
  room.forEach((existingClient) => {
    if (existingClient !== client && existingClient.readyState === 1) {
      client.send(
        JSON.stringify({
          type: "presence",
          action: "joined",
          user: getPublicUser(existingClient.user),
        }),
      );
    }
  });
  broadcastToRoom(
    boardId,
    {
      type: "presence",
      action: "joined",
      user: getPublicUser(user),
    },
    client,
  );

  client.on("message", async (rawMessage) => {
    let message;
    try {
      message = JSON.parse(rawMessage.toString());
    } catch {
      return;
    }

    if (message.type === "cursor") {
      if (
        Number.isFinite(message.x) &&
        Number.isFinite(message.y) &&
        Number.isFinite(message.scale)
      ) {
        broadcastToRoom(
          boardId,
          {
            type: "cursor",
            user: getPublicUser(user),
            x: message.x,
            y: message.y,
            scale: message.scale,
          },
          client,
        );
      }
      return;
    }

    if (message.type === "board-size") {
      if (
        ["owner", "editor"].includes(client.role) &&
        Number.isInteger(message.width) &&
        Number.isInteger(message.height) &&
        message.width >= 320 &&
        message.width <= 10000 &&
        message.height >= 240 &&
        message.height <= 10000
      ) {
        broadcastToRoom(
          boardId,
          {
            type: "board-size",
            width: message.width,
            height: message.height,
          },
          client,
        );
      }
      return;
    }

    if (message.type !== "document") {
      return;
    }

    if (!["owner", "editor"].includes(client.role)) {
      client.send(
        JSON.stringify({
          type: "error",
          message: "Viewer access cannot edit this board",
        }),
      );
      return;
    }

    const currentRevision = boardRevisions.get(boardId) || 0;
    if (message.baseRevision !== currentRevision) {
      client.send(
        JSON.stringify({
          type: "conflict",
          revision: currentRevision,
          documentState: board.content.documentState,
        }),
      );
      return;
    }

    const normalizedContent = normalizeContent({
      documentState: message.documentState,
    });
    const nextRevision = currentRevision + 1;
    board.content = normalizedContent;
    board.updatedAt = new Date().toISOString();
    boardRevisions.set(boardId, nextRevision);

    try {
      await persistBoardStore(boardStore);
      client.send(
        JSON.stringify({
          type: "document",
          revision: nextRevision,
          documentState: normalizedContent.documentState,
          userId: user.id,
        }),
      );
      broadcastToRoom(
        boardId,
        {
        type: "document",
        revision: nextRevision,
        documentState: normalizedContent.documentState,
        userId: user.id,
        },
        client,
      );
    } catch (error) {
      client.send(
        JSON.stringify({
          type: "error",
          message: "Failed to persist collaborative update",
        }),
      );
      console.error("Failed to persist collaborative update:", error);
    }
  });

  client.on("close", () => {
    room.delete(client);
    broadcastToRoom(boardId, {
      type: "presence",
      action: "left",
      user: getPublicUser(user),
    });
    if (room.size === 0) {
      collaborationRooms.delete(boardId);
    }
  });
});

httpServer.listen(port, () => {
  console.log(`Mock backend running on http://localhost:${port}`);
});
