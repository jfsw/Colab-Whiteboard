import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { boardsService } from "../services";
import "../styles/Boards.css";

const ACCEPTED_VISIBILITY = ["team", "private", "personal"];
const ACCENT_PALETTE = ["#5cc7ff", "#ffbf5f", "#8be08f", "#ff8fa7", "#d8b4ff"];

const MOCK_BOARDS = [
  {
    id: "mock-1",
    name: "Q2 Product Sprint",
    description:
      "Priorities, timeline, and owner mapping for the April release train.",
    visibility: "team",
    members: 7,
    lastEditedMinutes: 18,
    starred: true,
    template: "Sprint plan",
    tags: ["Roadmap", "Backlog", "Milestones", "Risks"],
    accent: "#5cc7ff",
    archived: false,
  },
  {
    id: "mock-2",
    name: "Design Review Wall",
    description:
      "Moodboards, critique notes, and UI alternatives for the dashboard refresh.",
    visibility: "team",
    members: 4,
    lastEditedMinutes: 65,
    starred: false,
    template: "Design critique",
    tags: ["Moodboard", "UI", "Feedback", "Actions"],
    accent: "#d8b4ff",
    archived: false,
  },
  {
    id: "mock-3",
    name: "Interview Insight Cluster",
    description:
      "Tagged user interview highlights grouped by friction and opportunity.",
    visibility: "private",
    members: 2,
    lastEditedMinutes: 140,
    starred: true,
    template: "Research synthesis",
    tags: ["Interviews", "Themes", "Jobs to be done"],
    accent: "#8be08f",
    archived: false,
  },
  {
    id: "mock-4",
    name: "Onboarding Experience Map",
    description:
      "Current and target state journey map for first-session activation.",
    visibility: "team",
    members: 5,
    lastEditedMinutes: 320,
    starred: false,
    template: "Journey map",
    tags: ["Flow", "Pain points", "Activation"],
    accent: "#ffbf5f",
    archived: false,
  },
  {
    id: "mock-5",
    name: "Solo Sandbox",
    description:
      "A private scratch board for rough ideas before sharing with the team.",
    visibility: "personal",
    members: 1,
    lastEditedMinutes: 540,
    starred: false,
    template: "Blank board",
    tags: ["Draft", "Sketches", "Notes"],
    accent: "#ff8fa7",
    archived: false,
  },
  {
    id: "mock-6",
    name: "Archive: Legacy IA",
    description:
      "Old information architecture explorations kept for reference only.",
    visibility: "team",
    members: 3,
    lastEditedMinutes: 7600,
    starred: false,
    template: "Information architecture",
    tags: ["Legacy", "Structure", "Reference"],
    accent: "#5cc7ff",
    archived: true,
  },
];

const BOARD_TEMPLATES = [
  {
    name: "Design Crit Studio",
    description:
      "Frames, critique points, and next action ownership for visual reviews.",
    visibility: "team",
    members: 5,
    template: "Design critique",
    tags: ["Screens", "Feedback", "Priorities"],
    accent: "#d8b4ff",
  },
  {
    name: "Growth Experiment Grid",
    description:
      "Hypothesis matrix, success metrics, and rollout checkpoints in one place.",
    visibility: "team",
    members: 6,
    template: "Experiment board",
    tags: ["Hypothesis", "Metrics", "Results"],
    accent: "#8be08f",
  },
  {
    name: "Weekly Standup Wall",
    description:
      "Progress snapshots, blockers, and follow-up tasks for async standups.",
    visibility: "personal",
    members: 1,
    template: "Status board",
    tags: ["Updates", "Blockers", "Wins"],
    accent: "#ffbf5f",
  },
];

const formatLastEdited = (minutesAgo) => {
  if (minutesAgo < 60) {
    return `${minutesAgo}m ago`;
  }

  if (minutesAgo < 1440) {
    return `${Math.round(minutesAgo / 60)}h ago`;
  }

  return `${Math.round(minutesAgo / 1440)}d ago`;
};

const sanitizeTags = (value) => {
  if (!Array.isArray(value)) {
    return ["General"];
  }

  const tags = value
    .filter((item) => typeof item === "string")
    .map((item) => item.trim())
    .filter(Boolean);

  return tags.length > 0 ? tags : ["General"];
};

const normalizeBoards = (incomingBoards) => {
  if (!Array.isArray(incomingBoards) || incomingBoards.length === 0) {
    return [];
  }

  return incomingBoards.map((board, index) => {
    const rawVisibility =
      typeof board.visibility === "string"
        ? board.visibility.toLowerCase()
        : "team";
    const visibility = ACCEPTED_VISIBILITY.includes(rawVisibility)
      ? rawVisibility
      : "team";

    const parsedMembers = Number.parseInt(board.members, 10);
    const parsedMinutes = Number.parseInt(board.lastEditedMinutes, 10);

    return {
      id: board.id || `api-board-${index + 1}`,
      name: board.name || `Untitled board ${index + 1}`,
      description: board.description || "No description provided.",
      visibility,
      members:
        Number.isFinite(parsedMembers) && parsedMembers > 0 ? parsedMembers : 1,
      lastEditedMinutes:
        Number.isFinite(parsedMinutes) && parsedMinutes >= 0
          ? parsedMinutes
          : 30 + index * 12,
      starred: Boolean(board.starred),
      template: board.template || "Blank board",
      tags: sanitizeTags(board.tags),
      accent: board.accent || ACCENT_PALETTE[index % ACCENT_PALETTE.length],
      archived: Boolean(board.archived),
    };
  });
};

const Boards = () => {
  const navigate = useNavigate();
  const [boards, setBoards] = useState([]);
  const [loading, setLoading] = useState(true);
  const [usingMockData, setUsingMockData] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [visibilityFilter, setVisibilityFilter] = useState("all");
  const [sortBy, setSortBy] = useState("recent");
  const [showArchived, setShowArchived] = useState(false);

  useEffect(() => {
    let isMounted = true;

    const loadBoards = async () => {
      setLoading(true);

      try {
        const response = await boardsService.list();
        const rawBoards = Array.isArray(response) ? response : response?.boards;
        const apiBoards = normalizeBoards(rawBoards);

        if (!isMounted) {
          return;
        }

        if (apiBoards.length > 0) {
          setBoards(apiBoards);
          setUsingMockData(false);
        } else {
          setBoards(MOCK_BOARDS);
          setUsingMockData(true);
        }
      } catch {
        if (!isMounted) {
          return;
        }

        setBoards(MOCK_BOARDS);
        setUsingMockData(true);
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    loadBoards();

    return () => {
      isMounted = false;
    };
  }, []);

  const boardCounts = useMemo(() => {
    const active = boards.filter((board) => !board.archived).length;
    const archived = boards.filter((board) => board.archived).length;
    const starred = boards.filter(
      (board) => board.starred && !board.archived,
    ).length;

    return {
      active,
      archived,
      starred,
      total: boards.length,
    };
  }, [boards]);

  const visibleBoards = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase();

    let filtered = boards.filter((board) =>
      showArchived ? board.archived : !board.archived,
    );

    if (visibilityFilter !== "all") {
      filtered = filtered.filter(
        (board) => board.visibility === visibilityFilter,
      );
    }

    if (normalizedQuery) {
      filtered = filtered.filter((board) => {
        const searchableText = [
          board.name,
          board.description,
          board.template,
          ...board.tags,
        ]
          .join(" ")
          .toLowerCase();

        return searchableText.includes(normalizedQuery);
      });
    }

    const sorted = [...filtered];

    if (sortBy === "name") {
      sorted.sort((a, b) => a.name.localeCompare(b.name));
      return sorted;
    }

    if (sortBy === "collaborators") {
      sorted.sort((a, b) => b.members - a.members);
      return sorted;
    }

    sorted.sort((a, b) => a.lastEditedMinutes - b.lastEditedMinutes);
    return sorted;
  }, [boards, searchQuery, showArchived, sortBy, visibilityFilter]);

  const createMockBoard = () => {
    const template =
      BOARD_TEMPLATES[Math.floor(Math.random() * BOARD_TEMPLATES.length)];
    const suffix = String(Date.now()).slice(-4);

    const newBoard = {
      id: `mock-${Date.now()}`,
      name: `${template.name} ${suffix}`,
      description: template.description,
      visibility: template.visibility,
      members: template.members,
      lastEditedMinutes: 1,
      starred: false,
      template: template.template,
      tags: template.tags,
      accent: template.accent,
      archived: false,
    };

    setBoards((currentBoards) => [newBoard, ...currentBoards]);
    setUsingMockData(true);
  };

  const toggleStar = (boardId) => {
    setBoards((currentBoards) =>
      currentBoards.map((board) =>
        board.id === boardId ? { ...board, starred: !board.starred } : board,
      ),
    );
  };

  const toggleArchive = (boardId) => {
    setBoards((currentBoards) =>
      currentBoards.map((board) =>
        board.id === boardId ? { ...board, archived: !board.archived } : board,
      ),
    );
  };

  const handleOpenBoard = (board) => {
    navigate("/board", {
      state: {
        boardId: board.id,
        boardName: board.name,
      },
    });
  };

  return (
    <div className="boards-page">
      <div className="boards-shell">
        <section className="boards-hero">
          <div>
            <p className="boards-kicker">Workspace hub</p>
            <h1>Boards</h1>
            <p className="boards-subtitle">
              Move from rough mockups to live collaboration without leaving this
              screen.
            </p>
          </div>
          <button
            type="button"
            className="create-board-button"
            onClick={createMockBoard}
          >
            Create mock board
          </button>
        </section>

        <section className="boards-stats">
          <article className="stat-card">
            <span>Active boards</span>
            <strong>{boardCounts.active}</strong>
          </article>
          <article className="stat-card">
            <span>Archived boards</span>
            <strong>{boardCounts.archived}</strong>
          </article>
          <article className="stat-card">
            <span>Starred boards</span>
            <strong>{boardCounts.starred}</strong>
          </article>
          <article className="stat-card">
            <span>Total boards</span>
            <strong>{boardCounts.total}</strong>
          </article>
        </section>

        <section className="boards-controls">
          <label className="field">
            <span>Search</span>
            <input
              type="search"
              placeholder="Search board name, tags, or template"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
            />
          </label>

          <label className="field">
            <span>Visibility</span>
            <select
              value={visibilityFilter}
              onChange={(event) => setVisibilityFilter(event.target.value)}
            >
              <option value="all">All</option>
              <option value="team">Team</option>
              <option value="private">Private</option>
              <option value="personal">Personal</option>
            </select>
          </label>

          <label className="field">
            <span>Sort by</span>
            <select
              value={sortBy}
              onChange={(event) => setSortBy(event.target.value)}
            >
              <option value="recent">Most recent</option>
              <option value="name">Name</option>
              <option value="collaborators">Collaborators</option>
            </select>
          </label>

          <button
            type="button"
            className="archive-toggle"
            onClick={() => setShowArchived((current) => !current)}
          >
            {showArchived
              ? "Show active boards"
              : `Show archived (${boardCounts.archived})`}
          </button>
        </section>

        {usingMockData && !loading ? (
          <p className="boards-note">
            Using local mock boards right now. Connect the API to load your live
            workspace boards.
          </p>
        ) : null}

        {loading ? (
          <div className="boards-empty">
            <p>Loading boards...</p>
          </div>
        ) : visibleBoards.length === 0 ? (
          <div className="boards-empty">
            <h2>No matching boards</h2>
            <p>
              Adjust filters or create a mock board to kickstart a fresh space.
            </p>
            <button
              type="button"
              className="create-board-button"
              onClick={createMockBoard}
            >
              Create mock board
            </button>
          </div>
        ) : (
          <section className="boards-grid">
            {visibleBoards.map((board) => (
              <article
                key={board.id}
                className="board-card"
                style={{ "--board-accent": board.accent }}
              >
                <div className="board-card-head">
                  <span className={`board-visibility is-${board.visibility}`}>
                    {board.visibility}
                  </span>
                  <button
                    type="button"
                    className={`star-button ${board.starred ? "is-on" : ""}`}
                    onClick={() => toggleStar(board.id)}
                    aria-label={
                      board.starred
                        ? "Remove board from favorites"
                        : "Add board to favorites"
                    }
                  >
                    {board.starred ? "Unstar" : "Star"}
                  </button>
                </div>

                <h3>{board.name}</h3>
                <p>{board.description}</p>

                <div className="board-preview">
                  {board.tags.slice(0, 4).map((tag, index) => (
                    <span
                      key={`${board.id}-tag-${index}`}
                      className="preview-chip"
                    >
                      {tag}
                    </span>
                  ))}
                </div>

                <div className="board-meta">
                  <span>{board.members} collaborators</span>
                  <span>{board.template}</span>
                  <span>
                    Updated {formatLastEdited(board.lastEditedMinutes)}
                  </span>
                </div>

                <div className="board-actions">
                  <button
                    type="button"
                    className="board-action primary"
                    onClick={() => handleOpenBoard(board)}
                  >
                    Open
                  </button>
                  <button
                    type="button"
                    className="board-action"
                    onClick={() => toggleArchive(board.id)}
                  >
                    {board.archived ? "Restore" : "Archive"}
                  </button>
                </div>
              </article>
            ))}
          </section>
        )}
      </div>
    </div>
  );
};

export default Boards;
