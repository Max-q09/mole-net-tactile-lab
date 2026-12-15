export function rayAngleDeg(row: number, nRays = 22, midlineDeg = -90, fanStepDeg = 13.5): number {
  return midlineDeg + (row - (nRays - 1) / 2) * fanStepDeg;
}

export function describeArcWedge(
  startRow: number,
  nKeep: number,
  radius = 1.4,
  nRays = 22,
  midlineDeg = -90,
  fanStepDeg = 13.5,
): string {
  const firstDeg = rayAngleDeg(startRow, nRays, midlineDeg, fanStepDeg) - fanStepDeg / 2;
  const lastDeg = rayAngleDeg(startRow + nKeep - 1, nRays, midlineDeg, fanStepDeg) + fanStepDeg / 2;
  const a1 = (firstDeg * Math.PI) / 180;
  const a2 = (lastDeg * Math.PI) / 180;
  // cy = -y_cm in SVG
  const x1 = radius * Math.cos(a1);
  const y1 = -radius * Math.sin(a1);
  const x2 = radius * Math.cos(a2);
  const y2 = -radius * Math.sin(a2);
  const span = Math.abs(lastDeg - firstDeg);
  const largeArc = span > 180 ? 1 : 0;
  // Since y is flipped, increasing theta goes counter-clockwise in SVG (sweep-flag = 0)
  return `M 0 0 L ${x1.toFixed(4)} ${y1.toFixed(4)} A ${radius} ${radius} 0 ${largeArc} 0 ${x2.toFixed(4)} ${y2.toFixed(4)} Z`;
}
