import React from "react";
import {
  Bot,
  MousePointer2,
  Highlighter,
  PencilLine,
  Square,
  MoveRight,
  ALargeSmall,
  StickyNote,
  FilePlusCorner,
  Undo,
  Redo,
} from "lucide-react";
import Slider from "@mui/material/Slider";

const TOOL_BUTTONS = [
  { id: "select", title: "Select", Icon: MousePointer2 },
  { id: "highlighter", title: "Highlighter", Icon: Highlighter },
  { id: "brush", title: "Brush", Icon: PencilLine },
  { id: "shape", title: "Shapes", Icon: Square },
  { id: "line", title: "Line", Icon: MoveRight },
  { id: "text", title: "Text", Icon: ALargeSmall },
  { id: "sticky", title: "Sticky note", Icon: StickyNote },
  { id: "file", title: "File", Icon: FilePlusCorner },
];

const SHAPE_OPTIONS = ["rectangle", "ellipse", "triangle", "arrow"];
const LINE_STYLE_OPTIONS = ["solid", "dashed", "dotted"];
const LINE_ARROW_OPTIONS = ["none", "start", "end", "both"];
const TEXT_SIZE_OPTIONS = [14, 18, 24, 32];
const TEXT_WEIGHT_OPTIONS = ["regular", "bold", "italic"];
const TEXT_ALIGN_OPTIONS = ["left", "center", "right"];
const STICKY_SIZE_OPTIONS = ["S", "M", "L"];
const FILE_ACTIONS = [
  { label: "Image", title: "Upload image" },
  { label: "PDF", title: "Upload PDF" },
  { label: "Link", title: "Attach link" },
];

const getSliderValue = (value) => (Array.isArray(value) ? value[0] : value);

// Renders primary tool buttons and the animated auxiliary panel (popup/chatbot).
const WhiteboardToolbar = ({
  toolbarRef,
  auxPanelRef,
  activeTool,
  isChatbotActive,
  panelShellMode,
  panelContentMode,
  panelPhase,
  isPanelTransitioning,
  brushColor,
  brushSize,
  onToolClick,
  onBrushColorChange,
  onBrushSizeChange,
  onAiChatbotClick,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  toolOptions,
  onToolOptionChange,
  onShellTransitionEnd,
  onPanelLayerTransitionEnd,
}) => {
  const {
    highlighterOpacity,
    shapeType,
    shapeStrokeWidth,
    lineStyle,
    lineArrow,
    lineWidth,
    textSize,
    textWeight,
    textAlign,
    stickyColor,
    stickySize,
    fileAction,
  } = toolOptions;
  const isClosingShellWithVisibleContent =
    panelShellMode === "closed" &&
    panelPhase === "resizing" &&
    panelContentMode !== "closed";
  const isPanelOpen =
    panelShellMode !== "closed" || isClosingShellWithVisibleContent;
  const toolbarClassName = [
    "whiteboard-toolbar",
    isPanelOpen ? "open" : "",
    `shell-${panelShellMode}`,
    `content-${panelContentMode}`,
    `phase-${panelPhase}`,
    isPanelTransitioning ? "is-transitioning" : "",
  ]
    .filter(Boolean)
    .join(" ");
  // renders color input (change to custom later)
  const renderColorInput = ({ value, onChange, title, ariaLabel }) => (
    <label className="popup-color" title={title}>
      <input
        type="color"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-label={ariaLabel}
      />
    </label>
  );

  // slider control
  const renderSliderControl = ({
    value,
    onChange,
    min,
    max,
    step,
    ariaLabel,
  }) => (
    <div className="popup-slider">
      <Slider
        size="small"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(_, sliderValue) => onChange(getSliderValue(sliderValue))}
        valueLabelDisplay="auto"
        aria-label={ariaLabel}
      />
    </div>
  );

  // renders a group of chip buttons for selecting among discrete options (e.g. shape types, line styles)
  const renderChipGroup = ({
    options,
    activeValue,
    onSelect,
    getLabel,
    getTitle,
  }) => (
    <div className="popup-group">
      {options.map((option) => (
        <button
          key={String(option)}
          className={`popup-chip ${activeValue === option ? "active" : ""}`}
          onClick={() => onSelect(option)}
          title={getTitle(option)}
        >
          {getLabel(option)}
        </button>
      ))}
    </div>
  );

  // Shared controls for brush/highlighter paint tools.
  const renderPaintControls = ({ isHighlighter = false } = {}) => (
    <>
      <div className="popup-controls">
        {renderColorInput({
          value: brushColor,
          onChange: onBrushColorChange,
          title: "Color",
          ariaLabel: isHighlighter ? "Highlighter color" : "Brush color",
        })}
        {renderSliderControl({
          value: brushSize,
          onChange: onBrushSizeChange,
          min: 1,
          max: 20,
          step: 1,
          ariaLabel: isHighlighter ? "Highlighter size" : "Brush size",
        })}
      </div>
      {isHighlighter ? (
        <div className="popup-controls popup-controls--compact">
          <span className="popup-label">Opacity</span>
          {renderSliderControl({
            value: highlighterOpacity,
            onChange: (value) =>
              onToolOptionChange("highlighterOpacity", value),
            min: 10,
            max: 100,
            step: 5,
            ariaLabel: "Highlighter opacity",
          })}
        </div>
      ) : null}
    </>
  );

  const renderBrushControls = () => renderPaintControls();

  const renderHighlighterControls = () =>
    renderPaintControls({ isHighlighter: true });

  const renderShapeControls = () => (
    <>
      {renderChipGroup({
        options: SHAPE_OPTIONS,
        activeValue: shapeType,
        onSelect: (value) => onToolOptionChange("shapeType", value),
        getLabel: (shape) => shape.slice(0, 1).toUpperCase(),
        getTitle: (shape) => shape,
      })}
      <div className="popup-controls popup-controls--compact">
        {renderColorInput({
          value: brushColor,
          onChange: onBrushColorChange,
          title: "Shape color",
          ariaLabel: "Shape stroke color",
        })}
        {renderSliderControl({
          value: shapeStrokeWidth,
          onChange: (value) => onToolOptionChange("shapeStrokeWidth", value),
          min: 1,
          max: 12,
          step: 1,
          ariaLabel: "Shape stroke width",
        })}
      </div>
    </>
  );

  const renderLineControls = () => (
    <>
      {renderChipGroup({
        options: LINE_STYLE_OPTIONS,
        activeValue: lineStyle,
        onSelect: (value) => onToolOptionChange("lineStyle", value),
        getLabel: (style) => style[0].toUpperCase(),
        getTitle: (style) => style,
      })}
      {renderChipGroup({
        options: LINE_ARROW_OPTIONS,
        activeValue: lineArrow,
        onSelect: (value) => onToolOptionChange("lineArrow", value),
        getLabel: (arrow) => arrow[0].toUpperCase(),
        getTitle: (arrow) => arrow,
      })}
      <div className="popup-controls popup-controls--compact">
        {renderColorInput({
          value: brushColor,
          onChange: onBrushColorChange,
          title: "Line color",
          ariaLabel: "Line color",
        })}
        {renderSliderControl({
          value: lineWidth,
          onChange: (value) => onToolOptionChange("lineWidth", value),
          min: 1,
          max: 12,
          step: 1,
          ariaLabel: "Line width",
        })}
      </div>
    </>
  );

  const renderTextControls = () => (
    <>
      {renderChipGroup({
        options: TEXT_SIZE_OPTIONS,
        activeValue: textSize,
        onSelect: (value) => onToolOptionChange("textSize", value),
        getLabel: (size) => size,
        getTitle: (size) => `${size}px`,
      })}
      {renderChipGroup({
        options: TEXT_WEIGHT_OPTIONS,
        activeValue: textWeight,
        onSelect: (value) => onToolOptionChange("textWeight", value),
        getLabel: (weight) => weight[0].toUpperCase(),
        getTitle: (weight) => weight,
      })}
      {renderChipGroup({
        options: TEXT_ALIGN_OPTIONS,
        activeValue: textAlign,
        onSelect: (value) => onToolOptionChange("textAlign", value),
        getLabel: (align) => align[0].toUpperCase(),
        getTitle: (align) => align,
      })}
      {renderColorInput({
        value: brushColor,
        onChange: onBrushColorChange,
        title: "Text color",
        ariaLabel: "Text color",
      })}
    </>
  );

  const renderStickyControls = () => (
    <>
      {renderColorInput({
        value: stickyColor,
        onChange: (value) => onToolOptionChange("stickyColor", value),
        title: "Sticky note color",
        ariaLabel: "Sticky note color",
      })}
      {renderChipGroup({
        options: STICKY_SIZE_OPTIONS,
        activeValue: stickySize,
        onSelect: (value) => onToolOptionChange("stickySize", value),
        getLabel: (size) => size,
        getTitle: (size) => `${size} size`,
      })}
    </>
  );

  const renderFileControls = () => (
    <div className="popup-group">
      {FILE_ACTIONS.map((action) => (
        <button
          key={action.label}
          className={`popup-chip ${fileAction === action.label ? "active" : ""}`}
          title={action.title}
          onClick={() => onToolOptionChange("fileAction", action.label)}
        >
          {action.label}
        </button>
      ))}
    </div>
  );

  const popupRenderers = {
    highlighter: renderHighlighterControls,
    brush: renderBrushControls,
    shape: renderShapeControls,
    line: renderLineControls,
    text: renderTextControls,
    sticky: renderStickyControls,
    file: renderFileControls,
  };

  const renderPopupContent = () => {
    const renderForTool = popupRenderers[activeTool];
    return renderForTool ? renderForTool() : null;
  };
  const totalPrimaryButtons = TOOL_BUTTONS.length + 3;

  const handleShellTransitionEnd = (event) => {
    if (
      event.target !== event.currentTarget ||
      event.propertyName !== "height"
    ) {
      return;
    }

    onShellTransitionEnd?.();
  };

  const handlePanelLayerTransitionEnd = (event) => {
    if (
      event.target !== event.currentTarget ||
      event.propertyName !== "opacity"
    ) {
      return;
    }

    const layerMode = event.currentTarget.dataset.panelMode;
    if (layerMode !== panelContentMode) {
      return;
    }

    onPanelLayerTransitionEnd?.();
  };

  return (
    <div
      ref={toolbarRef}
      className={toolbarClassName}
      style={{ "--toolbar-button-count": totalPrimaryButtons }}
    >
      <div className="primary-buttons">
        {TOOL_BUTTONS.map(({ id, title, Icon }) => {
          const isActive =
            id === "select"
              ? activeTool === "select" && !isChatbotActive
              : activeTool === id;

          return (
            <button
              key={id}
              onClick={() => onToolClick(id)}
              className={`toolbar-btn ${isActive ? "active" : ""}`}
              title={title}
            >
              <Icon size={24} />
            </button>
          );
        })}
        <button
          onClick={onAiChatbotClick}
          className={`toolbar-btn toolbar-btn--ai ${isChatbotActive ? "active" : ""}`}
          title="AI chatbot"
        >
          <Bot size={24} />
        </button>
        <button
          className="toolbar-btn"
          title="Undo"
          onClick={onUndo}
          disabled={!canUndo}
        >
          <Undo size={24} />
        </button>
        <button
          className="toolbar-btn"
          title="Redo"
          onClick={onRedo}
          disabled={!canRedo}
        >
          <Redo size={24} />
        </button>
      </div>
      <div
        ref={auxPanelRef}
        className="toolbar-panel-shell"
        onTransitionEnd={handleShellTransitionEnd}
      >
        <div
          className="toolbar-panel-layer toolbar-panel-layer--chatbot"
          data-panel-mode="chatbot"
          onTransitionEnd={handlePanelLayerTransitionEnd}
        >
          <div className="ai-chatbot-panel-inner">
            <div className="ai-chatbot-header">
              <div>
                <div className="ai-chatbot-eyebrow">Mockup</div>
                <div className="ai-chatbot-title">AI chatbot</div>
              </div>
              <span className="ai-chatbot-status">Preview</span>
            </div>
            <div className="ai-chatbot-body">
              <div className="ai-chatbot-bubble ai-chatbot-bubble--assistant">
                Ask me to summarize a board, rewrite notes, or draft a
                follow-up.
              </div>
              <div className="ai-chatbot-bubble ai-chatbot-bubble--user">
                Turn this sketch into meeting notes.
              </div>
              <div className="ai-chatbot-bubble ai-chatbot-bubble--assistant">
                I can do that. This panel is just a visual placeholder for now.
              </div>
            </div>
            <div className="ai-chatbot-composer">
              <textarea
                className="ai-chatbot-input"
                placeholder="Type a message to the chatbot..."
                rows={4}
                readOnly
              />
              <div className="ai-chatbot-footer">
                <span className="ai-chatbot-hint">Mock interaction only</span>
                <button className="ai-chatbot-send" type="button">
                  Send
                </button>
              </div>
            </div>
          </div>
        </div>
        <div
          className="toolbar-panel-layer toolbar-panel-layer--popup"
          data-panel-mode="popup"
          onTransitionEnd={handlePanelLayerTransitionEnd}
        >
          <div className="popup-buttons-inner">{renderPopupContent()}</div>
        </div>
      </div>
    </div>
  );
};

export default WhiteboardToolbar;
