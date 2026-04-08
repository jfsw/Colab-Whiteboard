const clamp = (value, min, max) => Math.min(Math.max(value, min), max);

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
  borderRadius,
}) => {
  const radius = normalizeRadius({
    left,
    top,
    right,
    bottom,
    borderRadius,
  });

  return `
    M ${left + radius} ${top}
    L ${right - radius} ${top}
    A ${radius} ${radius} 0 0 1 ${right} ${top + radius}

    L ${right} ${bottom - radius}
    A ${radius} ${radius} 0 0 1 ${right - radius} ${bottom}

    L ${left + radius} ${bottom}
    A ${radius} ${radius} 0 0 1 ${left} ${bottom - radius}

    L ${left} ${top + radius}
    A ${radius} ${radius} 0 0 1 ${left + radius} ${top}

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
  borderRadius,
}) => {
  const radius = normalizeRadius({
    left,
    top,
    right,
    bottom,
    borderRadius,
  });
  const resolvedNotchRight = clamp(notchRight, left, right - radius * 2);
  const resolvedNotchTop = clamp(notchTop, top + radius, bottom - radius);

  return `
    M ${left + radius} ${top}
    L ${right - radius} ${top}
    A ${radius} ${radius} 0 0 1 ${right} ${top + radius}

    L ${right} ${bottom - radius}
    A ${radius} ${radius} 0 0 1 ${right - radius} ${bottom}

    L ${resolvedNotchRight + radius} ${bottom}
    A ${radius} ${radius} 0 0 1 ${resolvedNotchRight} ${bottom - radius}

    L ${resolvedNotchRight} ${resolvedNotchTop + radius}
    A ${radius} ${radius} 0 0 0 ${resolvedNotchRight - radius} ${resolvedNotchTop}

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
  strokeWidth = 5,
  borderRadius = 20,
  toolbarMargin = 10,
}) => {
  const offset = strokeWidth / 2;
  const left = offset;
  const top = offset;
  const right = width - offset;
  const bottom = height - offset;

  const toolbarBottom = height - toolbarHeight - toolbarMargin;
  const notchTop = clamp(
    toolbarBottom,
    top + borderRadius,
    bottom - borderRadius,
  );
  const notchRight = toolbarWidth + toolbarMargin + offset;

  return createNotchedRoundedRectPath({
    left,
    top,
    right,
    bottom,
    notchRight,
    notchTop,
    borderRadius,
  });
};

// Generates a left-inset rounded rectangle used for full-height chatbot layout.
export const createInsetRoundedRectPath = ({
  width,
  height,
  leftInset = 0,
  strokeWidth = 5,
  borderRadius = 20,
}) => {
  const offset = strokeWidth / 2;
  const left = clamp(leftInset, offset, width - offset - borderRadius * 2);
  const top = offset;
  const right = width - offset;
  const bottom = height - offset;

  return createRoundedRectPath({
    left,
    top,
    right,
    bottom,
    borderRadius,
  });
};
