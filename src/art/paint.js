export const TAU = Math.PI * 2;
export const unit = value => Math.max(0, Math.min(1, value));

export function seedRandom(seed, x = 0, y = 0) {
  let state = (seed | 0) ^ Math.imul(x, 0x1f123bb5) ^ Math.imul(y, 0x5f356495);
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let value = Math.imul(state ^ (state >>> 15), state | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 0x100000000;
  };
}

export function polygon(ctx, color, points, outline, width = 1) {
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (const point of points.slice(1)) ctx.lineTo(...point);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  if (outline) {
    ctx.strokeStyle = outline;
    ctx.lineWidth = width;
    ctx.stroke();
  }
}

export function line(ctx, color, width, ...points) {
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (const point of points.slice(1)) ctx.lineTo(...point);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

export function ellipse(ctx, color, x, y, rx, ry, tilt = 0) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, tilt, 0, TAU);
  ctx.fill();
}

export function gradient(ctx, x0, y0, x1, y1, stops) {
  const paint = ctx.createLinearGradient(x0, y0, x1, y1);
  for (const [offset, color] of stops) paint.addColorStop(offset, color);
  return paint;
}

export function glow(ctx, x, y, radius, color, alpha = 1) {
  if (radius <= 0 || alpha <= 0) return;
  const light = ctx.createRadialGradient(x, y, 0, x, y, radius);
  light.addColorStop(0, color);
  light.addColorStop(1, 'transparent');
  ctx.save();
  ctx.globalAlpha *= unit(alpha);
  ellipse(ctx, light, x, y, radius, radius);
  ctx.restore();
}

export function diamond(ctx, x, y, rx, ry, color, facet) {
  polygon(ctx, color, [[x, y - ry], [x + rx, y], [x, y + ry], [x - rx, y]]);
  if (facet) polygon(ctx, facet, [[x, y - ry], [x, y + ry], [x - rx, y]]);
}
