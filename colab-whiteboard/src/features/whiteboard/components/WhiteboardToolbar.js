import React, { useState } from "react";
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
}) => {
  const [highlighterOpacity, setHighlighterOpacity] = useState(45);
  const [shapeType, setShapeType] = useState("rectangle");
  const [shapeStrokeWidth, setShapeStrokeWidth] = useState(2);
  const [lineStyle, setLineStyle] = useState("solid");
  const [lineArrow, setLineArrow] = useState("none");
  const [lineWidth, setLineWidth] = useState(2);
  const [textSize, setTextSize] = useState(18);
  const [textWeight, setTextWeight] = useState("regular");
  const [textAlign, setTextAlign] = useState("left");
  const [stickyColor, setStickyColor] = useState("#ffd966");
  const [stickySize, setStickySize] = useState("M");
  const isPanelOpen = panelShellMode !== "closed";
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

  const renderPaintControls = (isHighlighter = false) => (
    <>
      <div className="popup-controls">
        <label className="popup-color" title="Color">
          <input
            type="color"
            value={brushColor}
            onChange={(event) => onBrushColorChange(event.target.value)}
            aria-label={isHighlighter ? "Highlighter color" : "Brush color"}
          />
        </label>
        <div className="popup-slider">
          <Slider
            size="small"
            min={1}
            max={20}
            step={1}
            value={brushSize}
            onChange={(_, value) => onBrushSizeChange(value)}
            valueLabelDisplay="auto"
            aria-label={isHighlighter ? "Highlighter size" : "Brush size"}
          />
        </div>
      </div>
      {isHighlighter ? (
        <div className="popup-controls popup-controls--compact">
          <span className="popup-label">Opacity</span>
          <div className="popup-slider">
            <Slider
              size="small"
              min={10}
              max={100}
              step={5}
              value={highlighterOpacity}
              onChange={(_, value) => setHighlighterOpacity(value)}
              valueLabelDisplay="auto"
              aria-label="Highlighter opacity"
            />
          </div>
        </div>
      ) : null}
    </>
  );

  const renderPopupContent = () => {
    switch (activeTool) {
      case "highlighter":
        return renderPaintControls(true);
      case "brush":
        return renderPaintControls(false);
      case "shape":
        return (
          <>
            <div className="popup-group">
              {["rectangle", "ellipse", "triangle", "arrow"].map((shape) => (
                <button
                  key={shape}
                  className={`popup-chip ${shapeType === shape ? "active" : ""}`}
                  onClick={() => setShapeType(shape)}
                  title={shape}
                >
                  {shape.slice(0, 1).toUpperCase()}
                </button>
              ))}
            </div>
            <div className="popup-controls popup-controls--compact">
              <label className="popup-color" title="Shape color">
                <input
                  type="color"
                  value={brushColor}
                  onChange={(event) => onBrushColorChange(event.target.value)}
                  aria-label="Shape stroke color"
                />
              </label>
              <div className="popup-slider">
                <Slider
                  size="small"
                  min={1}
                  max={12}
                  step={1}
                  value={shapeStrokeWidth}
                  onChange={(_, value) => setShapeStrokeWidth(value)}
                  valueLabelDisplay="auto"
                  aria-label="Shape stroke width"
                />
              </div>
            </div>
          </>
        );
      case "line":
        return (
          <>
            <div className="popup-group">
              {["solid", "dashed", "dotted"].map((style) => (
                <button
                  key={style}
                  className={`popup-chip ${lineStyle === style ? "active" : ""}`}
                  onClick={() => setLineStyle(style)}
                  title={style}
                >
                  {style[0].toUpperCase()}
                </button>
              ))}
            </div>
            <div className="popup-group">
              {["none", "start", "end", "both"].map((arrow) => (
                <button
                  key={arrow}
                  className={`popup-chip ${lineArrow === arrow ? "active" : ""}`}
                  onClick={() => setLineArrow(arrow)}
                  title={arrow}
                >
                  {arrow[0].toUpperCase()}
                </button>
              ))}
            </div>
            <div className="popup-controls popup-controls--compact">
              <label className="popup-color" title="Line color">
                <input
                  type="color"
                  value={brushColor}
                  onChange={(event) => onBrushColorChange(event.target.value)}
                  aria-label="Line color"
                />
              </label>
              <div className="popup-slider">
                <Slider
                  size="small"
                  min={1}
                  max={12}
                  step={1}
                  value={lineWidth}
                  onChange={(_, value) => setLineWidth(value)}
                  valueLabelDisplay="auto"
                  aria-label="Line width"
                />
              </div>
            </div>
          </>
        );
      case "text":
        return (
          <>
            <div className="popup-group">
              {[14, 18, 24, 32].map((size) => (
                <button
                  key={size}
                  className={`popup-chip ${textSize === size ? "active" : ""}`}
                  onClick={() => setTextSize(size)}
                  title={`${size}px`}
                >
                  {size}
                </button>
              ))}
            </div>
            <div className="popup-group">
              {["regular", "bold", "italic"].map((weight) => (
                <button
                  key={weight}
                  className={`popup-chip ${textWeight === weight ? "active" : ""}`}
                  onClick={() => setTextWeight(weight)}
                  title={weight}
                >
                  {weight[0].toUpperCase()}
                </button>
              ))}
            </div>
            <div className="popup-group">
              {["left", "center", "right"].map((align) => (
                <button
                  key={align}
                  className={`popup-chip ${textAlign === align ? "active" : ""}`}
                  onClick={() => setTextAlign(align)}
                  title={align}
                >
                  {align[0].toUpperCase()}
                </button>
              ))}
            </div>
            <label className="popup-color" title="Text color">
              <input
                type="color"
                value={brushColor}
                onChange={(event) => onBrushColorChange(event.target.value)}
                aria-label="Text color"
              />
            </label>
          </>
        );
      case "sticky":
        return (
          <>
            <label className="popup-color" title="Sticky note color">
              <input
                type="color"
                value={stickyColor}
                onChange={(event) => setStickyColor(event.target.value)}
                aria-label="Sticky note color"
              />
            </label>
            <div className="popup-group">
              {["S", "M", "L"].map((size) => (
                <button
                  key={size}
                  className={`popup-chip ${stickySize === size ? "active" : ""}`}
                  onClick={() => setStickySize(size)}
                  title={`${size} size`}
                >
                  {size}
                </button>
              ))}
            </div>
          </>
        );
      case "file":
        return (
          <div className="popup-group">
            {[
              { label: "Image", title: "Upload image" },
              { label: "PDF", title: "Upload PDF" },
              { label: "Link", title: "Attach link" },
            ].map((action) => (
              <button
                key={action.label}
                className="popup-chip"
                title={action.title}
              >
                {action.label}
              </button>
            ))}
          </div>
        );
      default:
        return null;
    }
  };

  return (
    <div ref={toolbarRef} className={toolbarClassName}>
      <div className="primary-buttons">
        <button
          onClick={() => onToolClick("select")}
          className={`toolbar-btn ${
            activeTool === "select" && !isChatbotActive ? "active" : ""
          }`}
          title="Select"
        >
          <MousePointer2 size={24} />
        </button>
        <button
          onClick={() => onToolClick("highlighter")}
          className={`toolbar-btn ${activeTool === "highlighter" ? "active" : ""}`}
          title="Highlighter"
        >
          <Highlighter size={24} />
        </button>
        <button
          onClick={() => onToolClick("brush")}
          className={`toolbar-btn ${activeTool === "brush" ? "active" : ""}`}
          title="Brush"
        >
          <PencilLine size={24} />
        </button>
        <button
          onClick={() => onToolClick("shape")}
          className={`toolbar-btn ${activeTool === "shape" ? "active" : ""}`}
          title="Shapes"
        >
          <Square size={24} />
        </button>
        <button
          onClick={() => onToolClick("line")}
          className={`toolbar-btn ${activeTool === "line" ? "active" : ""}`}
          title="Line"
        >
          <MoveRight size={24} />
        </button>
        <button
          onClick={() => onToolClick("text")}
          className={`toolbar-btn ${activeTool === "text" ? "active" : ""}`}
          title="Text"
        >
          <ALargeSmall size={24} />
        </button>
        <button
          onClick={() => onToolClick("sticky")}
          className={`toolbar-btn ${activeTool === "sticky" ? "active" : ""}`}
          title="Sticky note"
        >
          <StickyNote size={24} />
        </button>
        <button
          onClick={() => onToolClick("file")}
          className={`toolbar-btn ${activeTool === "file" ? "active" : ""}`}
          title="File"
        >
          <FilePlusCorner size={24} />
        </button>
        <button
          onClick={onAiChatbotClick}
          className={`toolbar-btn toolbar-btn--ai ${isChatbotActive ? "active" : ""}`}
          title="AI chatbot"
        >
          <Bot size={24} />
        </button>
        <button className="toolbar-btn" title="Undo">
          <Undo size={24} />
        </button>
        <button className="toolbar-btn" title="Redo">
          <Redo size={24} />
        </button>
      </div>
      <div ref={auxPanelRef} className="toolbar-panel-shell">
        <div className="toolbar-panel-layer toolbar-panel-layer--chatbot">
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
        <div className="toolbar-panel-layer toolbar-panel-layer--popup">
          <div className="popup-buttons-inner">{renderPopupContent()}</div>
        </div>
      </div>
    </div>
  );
};

export default WhiteboardToolbar;
