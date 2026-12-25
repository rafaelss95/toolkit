export function drawingBoxes(): ReadonlyArray<PageBox | null> {
  const hiddenSelector = 'clipPath, defs, marker, mask, pattern, symbol';
  const shapeSelector = 'circle, ellipse, line, path, polygon, polyline, rect, use';
  const sideCount = 2;
  const isDrawn = (shape: SVGGraphicsElement): boolean => {
    const { fill, stroke } = getComputedStyle(shape);
    const isPainted = shape.localName === 'use' || fill !== 'none' || stroke !== 'none';
    return (
      isPainted &&
      shape.checkVisibility({ opacityProperty: true, visibilityProperty: true }) &&
      shape.closest(hiddenSelector) == null
    );
  };
  const boxOf = (shape: SVGGraphicsElement): PageBox => {
    const matrix = shape.getScreenCTM() ?? new DOMMatrix();
    const { height, width, x: left, y: top } = shape.getBBox();
    const { stroke, strokeWidth } = getComputedStyle(shape);
    const strokeReach = stroke === 'none' ? 0 : Number(strokeWidth.replace('px', '')) / sideCount;
    const leftReach = Math.hypot(matrix.a, matrix.c) * strokeReach;
    const topReach = Math.hypot(matrix.b, matrix.d) * strokeReach;
    const corners = [
      new DOMPoint(left, top),
      new DOMPoint(left + width, top),
      new DOMPoint(left, top + height),
      new DOMPoint(left + width, top + height),
    ].map((corner) => corner.matrixTransform(matrix));
    return {
      bottom: Math.max(...corners.map((corner) => corner.y)) + topReach,
      left: Math.min(...corners.map((corner) => corner.x)) - leftReach,
      right: Math.max(...corners.map((corner) => corner.x)) + leftReach,
      top: Math.min(...corners.map((corner) => corner.y)) - topReach,
    };
  };
  return Array.from(document.querySelectorAll('svg'), (drawing) => {
    const shapes = [...drawing.querySelectorAll<SVGGraphicsElement>(shapeSelector)];
    const boxes = shapes.flatMap((shape) => (isDrawn(shape) ? [boxOf(shape)] : []));
    return boxes.length === 0
      ? null
      : {
          bottom: Math.max(...boxes.map((box) => box.bottom)),
          left: Math.min(...boxes.map((box) => box.left)),
          right: Math.max(...boxes.map((box) => box.right)),
          top: Math.min(...boxes.map((box) => box.top)),
        };
  });
}

export type PageBox = { bottom: number; left: number; right: number; top: number };
