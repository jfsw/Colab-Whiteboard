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
const BOARD_SIZE_PRESETS = [
  { id: "landscape", label: "Landscape", width: 1600, height: 900 },
  { id: "square", label: "Square", width: 1200, height: 1200 },
  { id: "presentation", label: "Presentation", width: 1920, height: 1080 },
];

const BoardsToolbar = ({
  boards = [],
  isLoading = false,
  loadError = "",
  onRefreshBoards = () => {},
  onDisplayedBoardsChange = () => {},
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
  const [newBoardVisibility, setNewBoardVisibility] = useState("private");
  const [newBoardSize, setNewBoardSize] = useState("landscape");
  const [newBoardWidth, setNewBoardWidth] = useState(1600);
  const [newBoardHeight, setNewBoardHeight] = useState(900);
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

  const handleCreateBoard = async () => {
    setCreateError("");
    const trimmedName = newBoardName.trim();

    if (!trimmedName) {
      setCreateError("Board name is required.");
      return;
    }

    const width = Number(newBoardWidth);
    const height = Number(newBoardHeight);
    if (
      !Number.isInteger(width) ||
      !Number.isInteger(height) ||
      width < 320 ||
      width > 10000 ||
      height < 240 ||
      height > 10000
    ) {
      setCreateError("Size must be a whole number between 320×240 and 10000×10000.");
      return;
    }

    setIsCreatingBoard(true);
    try {
      await boardsService.create({
        name: trimmedName,
        visibility: newBoardVisibility,
        width,
        height,
      });
      setNewBoardName("");
      setNewBoardVisibility("private");
      setNewBoardSize("landscape");
      setNewBoardWidth(1600);
      setNewBoardHeight(900);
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
                <select
                  className="boards-popup-input"
                  value={newBoardVisibility}
                  onChange={(event) => setNewBoardVisibility(event.target.value)}
                >
                  <option value="private">Private board</option>
                  <option value="public">Public board</option>
                </select>
                <label className="boards-popup-label" htmlFor="board-size">
                  Board size
                </label>
                <select
                  id="board-size"
                  className="boards-popup-input"
                  value={newBoardSize}
                  onChange={(event) => {
                    const nextSize = event.target.value;
                    setNewBoardSize(nextSize);
                    const preset = BOARD_SIZE_PRESETS.find(
                      (item) => item.id === nextSize,
                    );
                    if (preset) {
                      setNewBoardWidth(preset.width);
                      setNewBoardHeight(preset.height);
                    }
                  }}
                >
                  {BOARD_SIZE_PRESETS.map((preset) => (
                    <option key={preset.id} value={preset.id}>
                      {preset.label} ({preset.width} × {preset.height})
                    </option>
                  ))}
                  <option value="custom">Custom</option>
                </select>
                {newBoardSize === "custom" ? (
                  <div className="boards-size-fields">
                    <label className="boards-popup-label">
                      Width
                      <input
                        className="boards-popup-input"
                        type="number"
                        min="320"
                        max="10000"
                        value={newBoardWidth}
                        onChange={(event) => setNewBoardWidth(event.target.value)}
                      />
                    </label>
                    <label className="boards-popup-label">
                      Height
                      <input
                        className="boards-popup-input"
                        type="number"
                        min="240"
                        max="10000"
                        value={newBoardHeight}
                        onChange={(event) => setNewBoardHeight(event.target.value)}
                      />
                    </label>
                  </div>
                ) : null}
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
