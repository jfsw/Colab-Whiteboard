import React, { useEffect, useMemo, useState } from "react";
import {
  CheckCheck,
  Filter,
  LayoutGrid,
  Plus,
  RefreshCw,
  Trash2,
} from "lucide-react";
import { boardsService } from "../../../services/boardsService";

const TOOL_BUTTONS = [
  { id: "home", title: "Boards / hide menus", Icon: LayoutGrid },
  { id: "create", title: "New board", Icon: Plus },
  { id: "organize", title: "Filter and sort", Icon: Filter },
];

const SORT_OPTIONS = ["Updated", "Name", "Owner"];
const DEFAULT_PREVIEW_VISIBLE_SPAN = 64;
const DEFAULT_PREVIEW_FADE_LENGTH = 18;

const BoardsToolbar = ({
  boards = [],
  isLoading = false,
  loadError = "",
  onRefreshBoards = () => {},
  onDisplayedBoardsChange = () => {},
  previewVisibleSpan = DEFAULT_PREVIEW_VISIBLE_SPAN,
  previewFadeLength = DEFAULT_PREVIEW_FADE_LENGTH,
  onPreviewVisibleSpanChange = () => {},
  onPreviewFadeLengthChange = () => {},
  displayedBoardsCount = 0,
  selectedBoardsCount = 0,
  selectedDisplayedBoardsCount = 0,
  isAllDisplayedSelected = false,
  isDeletingBoards = false,
  onSelectAllDisplayedBoards = () => {},
  onDeleteSelectedBoards = () => {},
  activeTool,
  onToolClick,
}) => {
  const [ownerFilter, setOwnerFilter] = useState("Everyone");
  const [searchTerm, setSearchTerm] = useState("");
  const [sortBy, setSortBy] = useState("Updated");
  const [sortDirection, setSortDirection] = useState("Descending");
  const [newBoardName, setNewBoardName] = useState("");
  const [newBoardOwner, setNewBoardOwner] = useState("");
  const [createError, setCreateError] = useState("");
  const [isCreatingBoard, setIsCreatingBoard] = useState(false);

  const ownerOptions = useMemo(() => {
    const owners = new Set(
      (boards || [])
        .map((board) => board.owner)
        .filter((owner) => Boolean(owner && owner.trim())),
    );

    return [
      "Everyone",
      ...Array.from(owners).sort((a, b) => a.localeCompare(b)),
    ];
  }, [boards]);

  const displayedBoards = useMemo(() => {
    let items = [...(boards || [])];

    if (ownerFilter !== "Everyone") {
      items = items.filter((board) => board.owner === ownerFilter);
    }

    const normalizedSearch = searchTerm.trim().toLowerCase();
    if (normalizedSearch) {
      items = items.filter((board) =>
        board.name?.toLowerCase().includes(normalizedSearch),
      );
    }

    const direction = sortDirection === "Ascending" ? 1 : -1;
    items.sort((a, b) => {
      if (sortBy === "Name") {
        return direction * (a.name || "").localeCompare(b.name || "");
      }

      if (sortBy === "Owner") {
        return direction * (a.owner || "").localeCompare(b.owner || "");
      }

      return direction * (a.updatedAt || "").localeCompare(b.updatedAt || "");
    });

    return items;
  }, [boards, ownerFilter, searchTerm, sortBy, sortDirection]);

  useEffect(() => {
    onDisplayedBoardsChange(displayedBoards);
  }, [displayedBoards, onDisplayedBoardsChange]);

  const panelMode = activeTool;
  const isPanelOpen = panelMode !== "home";
  const canToggleSelectDisplayed = displayedBoardsCount > 0;
  const canDeleteSelected = selectedBoardsCount > 0 && !isDeletingBoards;

  const renderChipGroup = ({ options, activeValue, onSelect }) => (
    <div className="boards-popup-group">
      {options.map((option) => (
        <button
          key={String(option)}
          type="button"
          className={`boards-popup-chip ${activeValue === option ? "active" : ""}`}
          onClick={() => onSelect(option)}
          title={option}
        >
          {option}
        </button>
      ))}
    </div>
  );

  const renderSection = (title, children, note) => (
    <section className="boards-popup-section">
      <header className="boards-popup-heading">{title}</header>
      {note ? <p className="boards-popup-note">{note}</p> : null}
      {children}
    </section>
  );

  const resetOrganizeFilters = () => {
    setOwnerFilter("Everyone");
    setSearchTerm("");
    setSortBy("Updated");
    setSortDirection("Descending");
  };

  const resetPreviewFadeControls = () => {
    onPreviewVisibleSpanChange(DEFAULT_PREVIEW_VISIBLE_SPAN);
    onPreviewFadeLengthChange(DEFAULT_PREVIEW_FADE_LENGTH);
  };

  const handleCreateBoard = async () => {
    setCreateError("");
    const trimmedName = newBoardName.trim();

    if (!trimmedName) {
      setCreateError("Board name is required.");
      return;
    }

    setIsCreatingBoard(true);
    try {
      await boardsService.create({
        name: trimmedName,
        owner: newBoardOwner.trim(),
      });
      setNewBoardName("");
      setNewBoardOwner("");
      await onRefreshBoards();
      onToolClick("home");
    } catch (error) {
      setCreateError(
        error instanceof Error ? error.message : "Failed to create board",
      );
    } finally {
      setIsCreatingBoard(false);
    }
  };

  const renderPopupContent = () => {
    switch (panelMode) {
      case "create":
        return (
          <>
            {renderSection(
              "Create Board",
              <div className="boards-create-form">
                <input
                  className="boards-popup-input"
                  type="text"
                  placeholder="Board name"
                  value={newBoardName}
                  onChange={(event) => setNewBoardName(event.target.value)}
                />
                <input
                  className="boards-popup-input"
                  type="text"
                  placeholder="Owner (optional)"
                  value={newBoardOwner}
                  onChange={(event) => setNewBoardOwner(event.target.value)}
                />
                {createError ? (
                  <div className="boards-inline-error" role="alert">
                    {createError}
                  </div>
                ) : null}
              </div>,
              "Create a board, then it will appear in the list below.",
            )}
            <div className="boards-panel-actions">
              <button
                type="button"
                className="boards-popup-chip boards-popup-chip--wide active"
                onClick={handleCreateBoard}
                disabled={isCreatingBoard || isLoading}
              >
                {isCreatingBoard ? "Creating..." : "Create board"}
              </button>
            </div>
          </>
        );
      case "organize":
        return (
          <>
            {renderSection(
              "Filter by owner",
              renderChipGroup({
                options: ownerOptions,
                activeValue: ownerFilter,
                onSelect: setOwnerFilter,
              }),
              "Choose who owns the boards you want to see.",
            )}
            {renderSection(
              "Search",
              <div className="boards-popup-controls boards-popup-controls--compact">
                <input
                  className="boards-popup-input"
                  type="text"
                  placeholder="Find board by name"
                  value={searchTerm}
                  onChange={(event) => setSearchTerm(event.target.value)}
                />
              </div>,
            )}
            {renderSection(
              "Sort by",
              renderChipGroup({
                options: SORT_OPTIONS,
                activeValue: sortBy,
                onSelect: setSortBy,
              }),
            )}
            {renderSection(
              "Direction",
              renderChipGroup({
                options: ["Descending", "Ascending"],
                activeValue: sortDirection,
                onSelect: setSortDirection,
              }),
            )}
            {renderSection(
              "Preview fade",
              <div className="boards-preview-controls">
                <label className="boards-preview-slider-row">
                  <div className="boards-preview-slider-header">
                    <span className="boards-popup-label">Visible span</span>
                    <span className="boards-preview-slider-value">
                      {previewVisibleSpan}%
                    </span>
                  </div>
                  <input
                    className="boards-preview-range"
                    type="range"
                    min="35"
                    max="90"
                    step="1"
                    value={previewVisibleSpan}
                    onChange={(event) =>
                      onPreviewVisibleSpanChange(Number(event.target.value))
                    }
                  />
                  <p className="boards-popup-note">
                    Keeps more of the preview visible on the right before it
                    fades left.
                  </p>
                </label>
                <label className="boards-preview-slider-row">
                  <div className="boards-preview-slider-header">
                    <span className="boards-popup-label">Fade length</span>
                    <span className="boards-preview-slider-value">
                      {previewFadeLength}%
                    </span>
                  </div>
                  <input
                    className="boards-preview-range"
                    type="range"
                    min="6"
                    max="40"
                    step="1"
                    value={previewFadeLength}
                    onChange={(event) =>
                      onPreviewFadeLengthChange(Number(event.target.value))
                    }
                  />
                  <p className="boards-popup-note">
                    Controls how gradually the preview dissolves into the
                    background.
                  </p>
                </label>
              </div>,
              "The preview stays as a background image and fades from the right side toward the left.",
            )}
            {loadError ? (
              <div className="boards-inline-error" role="alert">
                {loadError}
              </div>
            ) : null}
            {isLoading ? (
              <div className="boards-popup-note">Loading boards...</div>
            ) : null}
            <div className="boards-panel-actions">
              <button
                type="button"
                className="boards-popup-chip boards-popup-chip--wide"
                onClick={resetOrganizeFilters}
              >
                <RefreshCw size={14} />
                Reset filters
              </button>
              <button
                type="button"
                className="boards-popup-chip boards-popup-chip--wide"
                onClick={resetPreviewFadeControls}
              >
                <RefreshCw size={14} />
                Reset preview fade
              </button>
            </div>
          </>
        );
      default:
        return null;
    }
  };

  return (
    <div className={`boards-toolbar-shell ${isPanelOpen ? "open" : ""}`}>
      <div className="boards-toolbar-buttons">
        {TOOL_BUTTONS.map(({ id, title, Icon }) => {
          const isActive = activeTool === id;

          return (
            <button
              key={id}
              type="button"
              onClick={() => onToolClick(id)}
              className={`boards-toolbar-btn ${isActive ? "active" : ""}`}
              title={title}
            >
              <Icon size={24} />
            </button>
          );
        })}
        <div className="boards-toolbar-selection-actions">
          <button
            type="button"
            className={`boards-toolbar-btn ${isAllDisplayedSelected ? "boards-toolbar-btn--toggle-active" : ""}`}
            onClick={onSelectAllDisplayedBoards}
            disabled={!canToggleSelectDisplayed || isLoading}
            title={
              isAllDisplayedSelected
                ? "Deselect all visible boards"
                : "Select all visible boards"
            }
            aria-label={
              isAllDisplayedSelected
                ? "Deselect all visible boards"
                : "Select all visible boards"
            }
          >
            <CheckCheck size={24} />
          </button>
          <button
            type="button"
            className="boards-toolbar-btn boards-toolbar-btn--danger"
            onClick={onDeleteSelectedBoards}
            disabled={!canDeleteSelected || isLoading}
            title="Delete selected boards"
            aria-label={
              isDeletingBoards
                ? "Deleting selected boards"
                : `Delete selected boards (${selectedBoardsCount})`
            }
          >
            <Trash2 size={24} />
          </button>
        </div>
      </div>
      <div className="boards-toolbar-panel-shell" aria-hidden={!isPanelOpen}>
        <div className="boards-toolbar-panel-layer">{renderPopupContent()}</div>
      </div>
    </div>
  );
};

export default BoardsToolbar;
