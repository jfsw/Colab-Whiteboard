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
  const toolbarRight = toolbarWidth + toolbarMargin + offset;

  return `
    M ${offset + borderRadius} ${offset}
    L ${width - offset - borderRadius} ${offset}
    A ${borderRadius} ${borderRadius} 0 0 1 ${width - offset} ${offset + borderRadius}

    L ${width - offset} ${height - offset - borderRadius}
    A ${borderRadius} ${borderRadius} 0 0 1 ${width - offset - borderRadius} ${height - offset}

    L ${toolbarRight + borderRadius} ${height - offset}
    A ${borderRadius} ${borderRadius} 0 0 1 ${toolbarRight} ${height - offset - borderRadius}

    L ${toolbarRight} ${toolbarBottom + borderRadius}
    A ${borderRadius} ${borderRadius} 0 0 0 ${toolbarRight - borderRadius} ${toolbarBottom}

    L ${offset + borderRadius} ${toolbarBottom}
    A ${borderRadius} ${borderRadius} 0 0 1 ${offset} ${toolbarBottom - borderRadius}

    L ${offset} ${offset + borderRadius}
    A ${borderRadius} ${borderRadius} 0 0 1 ${offset + borderRadius} ${offset}

    Z
  `;
};
