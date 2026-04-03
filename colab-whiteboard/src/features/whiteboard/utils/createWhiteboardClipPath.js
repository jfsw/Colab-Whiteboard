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
  const toolbarBottom = height - toolbarHeight - toolbarMargin;
  const clampedToolbarBottom = Math.max(toolbarBottom, offset + borderRadius);
  const toolbarRight = toolbarWidth + toolbarMargin + offset;

  return `
    M ${offset + borderRadius} ${offset}
    L ${width - offset - borderRadius} ${offset}
    A ${borderRadius} ${borderRadius} 0 0 1 ${width - offset} ${offset + borderRadius}

    L ${width - offset} ${height - offset - borderRadius}
    A ${borderRadius} ${borderRadius} 0 0 1 ${width - offset - borderRadius} ${height - offset}

    L ${toolbarRight + borderRadius} ${height - offset}
    A ${borderRadius} ${borderRadius} 0 0 1 ${toolbarRight} ${height - offset - borderRadius}

    L ${toolbarRight} ${clampedToolbarBottom + borderRadius}
    A ${borderRadius} ${borderRadius} 0 0 0 ${toolbarRight - borderRadius} ${clampedToolbarBottom}

    L ${offset + borderRadius} ${clampedToolbarBottom}
    A ${borderRadius} ${borderRadius} 0 0 1 ${offset} ${clampedToolbarBottom - borderRadius}

    L ${offset} ${offset + borderRadius}
    A ${borderRadius} ${borderRadius} 0 0 1 ${offset + borderRadius} ${offset}

    Z
  `;
};

export const createInsetRoundedRectPath = ({
  width,
  height,
  leftInset = 0,
  strokeWidth = 5,
  borderRadius = 20,
}) => {
  const offset = strokeWidth / 2;
  const left = Math.min(
    Math.max(leftInset, offset),
    width - offset - borderRadius * 2,
  );

  return `
    M ${left + borderRadius} ${offset}
    L ${width - offset - borderRadius} ${offset}
    A ${borderRadius} ${borderRadius} 0 0 1 ${width - offset} ${offset + borderRadius}

    L ${width - offset} ${height - offset - borderRadius}
    A ${borderRadius} ${borderRadius} 0 0 1 ${width - offset - borderRadius} ${height - offset}

    L ${left + borderRadius} ${height - offset}
    A ${borderRadius} ${borderRadius} 0 0 1 ${left} ${height - offset - borderRadius}

    L ${left} ${offset + borderRadius}
    A ${borderRadius} ${borderRadius} 0 0 1 ${left + borderRadius} ${offset}

    Z
  `;
};
