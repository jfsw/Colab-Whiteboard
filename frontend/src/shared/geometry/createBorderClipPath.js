const clamp = (value, min, max) => Math.min(Math.max(value, min), max);

const createInsetBounds = ({ width, height, strokeWidth = 0 }) => {
  const inset = strokeWidth / 2;

  return {
    inset,
    left: inset,
    top: inset,
    right: width - inset,
    bottom: height - inset,
  };
};

// Prevents impossible radii for the current rectangle size.
const normalizeRadius = ({ left, top, right, bottom, borderRadius }) => {
  const width = Math.max(right - left, 0);
  const height = Math.max(bottom - top, 0);
  return clamp(borderRadius, 0, Math.min(width / 2, height / 2));
};

// Generic rounded rectangle path for reuse across pages and overlays.
export const createRoundedRectPath = ({
  left,
  top,
  right,
  bottom,
  leftOverlap = 0,
  borderRadius,
}) => {
  // Main corner roundness knob for this shape.
  const radius = normalizeRadius({
    left,
    top,
    right,
    bottom,
    borderRadius,
  });
  // Use overlap only to hide anti-alias seams when this edge sits under another layer.
  const resolvedLeftOverlap = clamp(leftOverlap, 0, radius);
  const leftEdge = left - resolvedLeftOverlap;
  // Keep corner tangency aligned with shifted left edge so both left corners stay symmetrical.
  const leftCornerX = leftEdge + radius;

  return `
    M ${leftCornerX} ${top}
    L ${right - radius} ${top}
    A ${radius} ${radius} 0 0 1 ${right} ${top + radius}

    L ${right} ${bottom - radius}
    A ${radius} ${radius} 0 0 1 ${right - radius} ${bottom}

    L ${leftCornerX} ${bottom}
    A ${radius} ${radius} 0 0 1 ${leftEdge} ${bottom - radius}

    L ${leftEdge} ${top + radius}
    A ${radius} ${radius} 0 0 1 ${leftCornerX} ${top}

    Z
  `;
};

// Generic rounded shape with a vertical left-side notch section.
export const createNotchedRoundedRectPath = ({
  left,
  top,
  right,
  bottom,
  notchRight,
  notchTop,
  notchOverlap = 0,
  borderRadius,
}) => {
  const radius = normalizeRadius({
    left,
    top,
    right,
    bottom,
    borderRadius,
  });
  // Move this right to widen the notch area.
  const resolvedNotchRight = clamp(notchRight, left, right - radius * 2);
  // Move this up/down to shift notch height on the left edge.
  const resolvedNotchTop = clamp(notchTop, top + radius, bottom - radius);
  // Use this only to hide AA seams between the notch border and overlaid UI.
  const resolvedNotchOverlap = clamp(notchOverlap, 0, radius);
  const notchX = clamp(
    resolvedNotchRight - resolvedNotchOverlap,
    left + radius,
    right - radius * 2,
  );

  return `
    M ${left + radius} ${top}
    L ${right - radius} ${top}
    A ${radius} ${radius} 0 0 1 ${right} ${top + radius}

    L ${right} ${bottom - radius}
    A ${radius} ${radius} 0 0 1 ${right - radius} ${bottom}

    L ${notchX + radius} ${bottom}
    A ${radius} ${radius} 0 0 1 ${notchX} ${bottom - radius}

    L ${notchX} ${resolvedNotchTop + radius}
    A ${radius} ${radius} 0 0 0 ${notchX - radius} ${resolvedNotchTop}

    L ${left + radius} ${resolvedNotchTop}
    A ${radius} ${radius} 0 0 1 ${left} ${resolvedNotchTop - radius}

    L ${left} ${top + radius}
    A ${radius} ${radius} 0 0 1 ${left + radius} ${top}

    Z
  `;
};

// Generates the main whiteboard outline that wraps around toolbar + auxiliary panel.
export const createWhiteboardClipPath = ({
  width,
  height,
  toolbarWidth = 0,
  toolbarHeight = 0,
  headerWidth = 0,
  headerHeight = 0,
  minimapWidth = 0,
  minimapHeight = 0,
  strokeWidth = 5,
  borderRadius = 20,
  toolbarMargin = 10,
  headerMargin = 5,
  minimapMargin = 5,
}) => {
  const { inset, left, top, right, bottom } = createInsetBounds({
    width,
    height,
    strokeWidth,
  });

  // Whiteboard toolbar sits at bottom-left, so notch starts above toolbar bottom edge.
  const toolbarBottom = height - toolbarHeight - toolbarMargin;
  const notchTop = clamp(
    toolbarBottom,
    top + borderRadius,
    bottom - borderRadius,
  );
  // This controls notch depth toward the right.
  const notchRight = toolbarWidth + toolbarMargin + inset;
  // Half-stroke overlap prevents thin background seams from anti-aliasing.
  const notchOverlap = Math.ceil(inset);
  const toolbarNotchRight = notchRight - notchOverlap;
  const radius = normalizeRadius({
    left,
    top,
    right,
    bottom,
    borderRadius,
  });
  // The board actions bar is centered at the bottom, so its notch opens upward.
  const headerNotchWidth = headerWidth + 8;
  const headerNotchLeft = clamp(
    (left + right - headerNotchWidth) / 2,
    left + radius,
    right - radius * 2,
  );
  const headerNotchRight = clamp(
    headerNotchLeft + headerNotchWidth,
    headerNotchLeft + radius * 2,
    right - radius,
  );
  const headerNotchTop = clamp(
    bottom - headerHeight - headerMargin - inset,
    top + radius * 2,
    bottom - radius,
  );
  const headerNotchRadius = clamp(
    radius,
    0,
    Math.min(
      (headerNotchRight - headerNotchLeft) / 2,
      (bottom - headerNotchTop) / 2,
    ),
  );
  const toolbarNotchRadius = clamp(
    radius,
    0,
    Math.min((toolbarNotchRight - left) / 2, (bottom - notchTop) / 2),
  );
  const minimapNotchLeft = clamp(
    right - minimapWidth - minimapMargin - inset,
    left + radius * 2,
    right - radius * 2,
  );
  const minimapNotchTop = clamp(
    bottom - minimapHeight - minimapMargin - inset,
    top + radius * 2,
    bottom - radius * 2,
  );
  const minimapNotchRadius = clamp(
    radius,
    0,
    Math.min((right - minimapNotchLeft) / 2, (bottom - minimapNotchTop) / 2),
  );

  return `
    M ${left + radius} ${top}
    L ${right - radius} ${top}

    A ${radius} ${radius} 0 0 1 ${right} ${top + radius}
    L ${right} ${minimapNotchTop - minimapNotchRadius}

    A ${minimapNotchRadius} ${minimapNotchRadius} 0 0 1 ${right - minimapNotchRadius} ${minimapNotchTop}
    L ${minimapNotchLeft + minimapNotchRadius} ${minimapNotchTop}
    A ${minimapNotchRadius} ${minimapNotchRadius} 0 0 0 ${minimapNotchLeft} ${minimapNotchTop + minimapNotchRadius}
    L ${minimapNotchLeft} ${bottom - minimapNotchRadius}
    A ${minimapNotchRadius} ${minimapNotchRadius} 0 0 1 ${minimapNotchLeft - minimapNotchRadius} ${bottom}
    L ${headerNotchRight + headerNotchRadius} ${bottom}

    A ${headerNotchRadius} ${headerNotchRadius} 0 0 1 ${headerNotchRight} ${bottom - headerNotchRadius}
    L ${headerNotchRight} ${headerNotchTop + headerNotchRadius}
    A ${headerNotchRadius} ${headerNotchRadius} 0 0 0 ${headerNotchRight - headerNotchRadius} ${headerNotchTop}
    L ${headerNotchLeft + headerNotchRadius} ${headerNotchTop}
    A ${headerNotchRadius} ${headerNotchRadius} 0 0 0 ${headerNotchLeft} ${headerNotchTop + headerNotchRadius}
    L ${headerNotchLeft} ${bottom - headerNotchRadius}
    A ${headerNotchRadius} ${headerNotchRadius} 0 0 1 ${headerNotchLeft - headerNotchRadius} ${bottom}

    L ${toolbarNotchRight + toolbarNotchRadius} ${bottom}
    A ${toolbarNotchRadius} ${toolbarNotchRadius} 0 0 1 ${toolbarNotchRight} ${bottom - toolbarNotchRadius}
    L ${toolbarNotchRight} ${notchTop + toolbarNotchRadius}
    A ${toolbarNotchRadius} ${toolbarNotchRadius} 0 0 0 ${toolbarNotchRight - toolbarNotchRadius} ${notchTop}

    L ${left + radius} ${notchTop}
    A ${radius} ${radius} 0 0 1 ${left} ${notchTop - radius}

    L ${left} ${top + radius}
    A ${radius} ${radius} 0 0 1 ${left + radius} ${top}
    Z
  `;
};

// Generates a left-inset rounded rectangle used for full-height chatbot layout.
export const createInsetRoundedRectPath = ({
  width,
  height,
  leftInset = 0,
  strokeWidth = 5,
  borderRadius = 20,
}) => {
  const { inset, top, right, bottom } = createInsetBounds({
    width,
    height,
    strokeWidth,
  });
  // Increase leftInset to push the entire shape rightward.
  const left = clamp(leftInset, inset, width - inset - borderRadius * 2);
  // Half-stroke overlap helps hide a hairline seam at the left boundary.
  const leftOverlap = Math.ceil(inset);

  return createRoundedRectPath({
    left,
    top,
    right,
    bottom,
    leftOverlap,
    borderRadius,
  });
};

// Generates a top-left notch intended for a vertical toolbar docked from the top edge.
export const createTopLeftNotchedClipPath = ({
  width,
  height,
  toolbarWidth = 0,
  toolbarHeight = 0,
  strokeWidth = 5,
  borderRadius = 20,
  toolbarMargin = 10,
}) => {
  const { inset, left, top, right, bottom } = createInsetBounds({
    width,
    height,
    strokeWidth,
  });
  const radius = normalizeRadius({
    left,
    top,
    right,
    bottom,
    borderRadius,
  });

  // Primary notch sizing knobs for top-left vertical toolbar layouts.
  // - Larger toolbarMargin => more breathing room around the toolbar.
  // - toolbarWidth/toolbarHeight come from the live toolbar element size.
  const notchRightTarget = toolbarWidth + toolbarMargin + inset;
  const notchBottomTarget = toolbarHeight + toolbarMargin + inset;

  // Guardrails to avoid self-intersecting paths when viewport is small.
  const notchRight = clamp(notchRightTarget, left + radius * 2, right - radius);
  const notchBottom = clamp(
    notchBottomTarget,
    top + radius * 2,
    bottom - radius,
  );
  // Inner-notch corner smoothness. Reduce for sharper notch corners.
  const notchRadius = clamp(
    radius,
    0,
    Math.min((notchRight - left) / 2, (notchBottom - top) / 2),
  );

  return `
    M ${notchRight + notchRadius} ${top}
    L ${right - radius} ${top}
    A ${radius} ${radius} 0 0 1 ${right} ${top + radius}

    L ${right} ${bottom - radius}
    A ${radius} ${radius} 0 0 1 ${right - radius} ${bottom}

    L ${left + radius} ${bottom}
    A ${radius} ${radius} 0 0 1 ${left} ${bottom - radius}

    L ${left} ${notchBottom - notchRadius}
    Q ${left - notchRadius} ${notchBottom} ${left + notchRadius} ${notchBottom}

    L ${notchRight - notchRadius} ${notchBottom}
    Q ${notchRight} ${notchBottom} ${notchRight} ${notchBottom - notchRadius}

    L ${notchRight} ${top + notchRadius}
    Q ${notchRight} ${top} ${notchRight + notchRadius} ${top}

    Z
  `;
};

// Generates a top-right notch for the whiteboard header controls.
export const createTopRightNotchedClipPath = ({
  width,
  height,
  headerWidth = 0,
  headerHeight = 0,
  strokeWidth = 5,
  borderRadius = 20,
  headerMargin = 10,
}) => {
  const { inset, left, top, right, bottom } = createInsetBounds({
    width,
    height,
    strokeWidth,
  });
  const radius = normalizeRadius({
    left,
    top,
    right,
    bottom,
    borderRadius,
  });
  const notchLeft = clamp(
    right - headerWidth - headerMargin - inset,
    left + radius * 2,
    right - radius * 2,
  );
  const notchBottom = clamp(
    top + headerHeight + headerMargin + inset,
    top + radius * 2,
    bottom - radius,
  );
  const notchRadius = clamp(
    radius,
    0,
    Math.min((right - notchLeft) / 2, (notchBottom - top) / 2),
  );

  return `
    M ${left + radius} ${top}
    L ${notchLeft - notchRadius} ${top}
    Q ${notchLeft} ${top} ${notchLeft} ${top + notchRadius}

    L ${notchLeft} ${notchBottom - notchRadius}
    Q ${notchLeft} ${notchBottom} ${notchLeft + notchRadius} ${notchBottom}

    L ${right - notchRadius} ${notchBottom}
    Q ${right} ${notchBottom} ${right} ${notchBottom - notchRadius}

    L ${right} ${bottom - radius}
    A ${radius} ${radius} 0 0 1 ${right - radius} ${bottom}
    L ${left + radius} ${bottom}
    A ${radius} ${radius} 0 0 1 ${left} ${bottom - radius}
    L ${left} ${top + radius}
    A ${radius} ${radius} 0 0 1 ${left + radius} ${top}
    Z
  `;
};
