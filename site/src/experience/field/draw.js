/**
 * Liminal Field — original, deterministic Canvas 2D filament renderer.
 *
 * Geometry is three intersecting ruled surfaces. Each hairline runs through a
 * deliberately narrow fold and opens into a different spatial direction. It
 * does not use the Observatory singularity shader or third-party artwork.
 */

const PALETTES = {
  cyan: ['rgba(25, 112, 135, 0)', 'rgba(68, 185, 205, .36)', 'rgba(177, 250, 250, .74)', 'rgba(56, 172, 192, .11)'],
  silver: ['rgba(45, 102, 119, 0)', 'rgba(125, 195, 206, .26)', 'rgba(223, 249, 246, .65)', 'rgba(95, 160, 178, .09)'],
  gold: ['rgba(118, 80, 42, 0)', 'rgba(186, 135, 76, .23)', 'rgba(239, 203, 139, .57)', 'rgba(161, 117, 61, .08)'],
};

const finite = (value, fallback = 0) => Number.isFinite(value) ? value : fallback;

export function fieldRenderBudget({ width = 1, height = 1, mobile = false } = {}) {
  const safeWidth = Math.max(1, finite(width, 1));
  const safeHeight = Math.max(1, finite(height, 1));
  // Software-rasterized 2D canvas needs far less work than a GPU benchmark.
  // The authored SVG already owns the static composition and fine highlights.
  const pixelBudget = mobile ? 220_000 : 480_000;
  const maxRatio = mobile ? 1 : 1.25;
  const ratio = Math.min(maxRatio, Math.sqrt(pixelBudget / (safeWidth * safeHeight)));
  return {
    pixelRatio: ratio,
    maxFramesPerSecond: mobile ? 15 : 30,
    // Slow, low-amplitude motion reads smoothly below display refresh rates.
    preferredFramesPerSecond: mobile ? 8 : 12,
    strandsPerSheet: mobile ? 20 : 38,
  };
}

function filamentPath(ctx, sheet, u, clock, chapter, w, h, mobile) {
  const drift = Math.sin(clock * .23 + u * 2.5 + sheet * 1.8) * .007;
  const spread = 1 + chapter * .09;
  const rise = mobile ? -.10 : 0;
  const x = value => value * w;
  const y = value => (value + rise) * h;

  if (sheet === 0) {
    // Suspended northern veil: dense upper filaments gather at a right fold.
    ctx.moveTo(x(.34 + u * .26), y(-.31 + u * .13));
    ctx.bezierCurveTo(
      x(.42 + u * .30), y(.04 - u * .22),
      x(.64 + u * .09 + drift), y(.31 + u * .13),
      x(.772 + u * .016 + drift), y(.328 + u * .013),
    );
    ctx.bezierCurveTo(
      x(.87 - u * .22), y(.35 + u * .18),
      x(1.03 + u * .08), y(.09 + u * .38 * spread),
      x(1.29 + u * .24), y(.01 + u * .41 * spread),
    );
  } else if (sheet === 1) {
    // Western crossing: a second, offset fold intersects the first surface.
    ctx.moveTo(x(-.23 + u * .40), y(.22 + u * .47));
    ctx.bezierCurveTo(
      x(.12 + u * .27), y(.23 - u * .19),
      x(.34 - u * .15), y(.60 + u * .24),
      x(.519 + u * .021 + drift), y(.525 + u * .015),
    );
    ctx.bezierCurveTo(
      x(.65 + u * .21), y(.40 - u * .34),
      x(.91 - u * .15), y(.35 + u * .34),
      x(1.28 + u * .28), y(.27 + u * .33 * spread),
    );
  } else {
    // Rising southern fabric: low, wide tails taper into the central crossing.
    ctx.moveTo(x(.03 + u * .32), y(1.34 - u * .03));
    ctx.bezierCurveTo(
      x(.23 + u * .33), y(.90 + u * .24),
      x(.49 - u * .10), y(.68 - u * .16),
      x(.525 + u * .024 + drift), y(.533 + u * .014),
    );
    ctx.bezierCurveTo(
      x(.57 - u * .22), y(.36 + u * .27),
      x(.90 + u * .21), y(.72 - u * .38),
      x(1.23 + u * .15), y(.86 + u * .32 * spread),
    );
  }
}

function sheetGradient(ctx, sheet, palette, w, h) {
  const endpoints = sheet === 0
    ? [.38, .05, .79, .43]
    : sheet === 1 ? [.17, .39, .78, .52] : [.25, .92, .78, .39];
  const gradient = ctx.createLinearGradient(
    endpoints[0] * w, endpoints[1] * h, endpoints[2] * w, endpoints[3] * h,
  );
  const colors = PALETTES[palette];
  gradient.addColorStop(0, colors[0]);
  gradient.addColorStop(.48, colors[1]);
  gradient.addColorStop(.78, colors[2]);
  gradient.addColorStop(1, colors[3]);
  return gradient;
}

/**
 * Draw one complete field frame. Coordinates are CSS pixels, not device pixels;
 * the caller owns the DPR transform and the animation lifecycle.
 */
export function drawLiminalField(ctx, {
  width,
  height,
  time = 0,
  chapter = 0,
  mobile = false,
  quality = 1,
} = {}) {
  const w = Math.max(1, finite(width, 1));
  const h = Math.max(1, finite(height, 1));
  const clock = finite(time);
  const phase = Math.min(1, Math.max(0, finite(chapter)));
  const budget = fieldRenderBudget({ width: w, height: h, mobile });
  const strandsPerSheet = Math.max(12, Math.round(budget.strandsPerSheet * Math.min(1, Math.max(.4, finite(quality, 1)))));

  ctx.clearRect(0, 0, w, h);
  ctx.save();
  // Source-over is significantly cheaper on non-GPU Canvas implementations.
  ctx.globalCompositeOperation = 'source-over';

  // Three broad creases preserve spatial depth without costly per-frame blur.
  // The SVG fallback supplies the static diffuse glow.
  for (let sheet = 0; sheet < 3; sheet++) {
    const glow = sheetGradient(ctx, sheet, 'cyan', w, h);
    ctx.strokeStyle = glow;
    ctx.lineWidth = mobile ? 2.2 : 2.8;
    ctx.globalAlpha = .46;
    ctx.beginPath();
    filamentPath(ctx, sheet, 0, clock, phase, w, h, mobile);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  for (let sheet = 0; sheet < 3; sheet++) {
    const cyan = sheetGradient(ctx, sheet, sheet === 1 ? 'silver' : 'cyan', w, h);
    const gold = sheetGradient(ctx, sheet, 'gold', w, h);

    for (let index = 0; index < strandsPerSheet; index++) {
      const u = index / (strandsPerSheet - 1) * 2 - 1;
      const glint = index % 21 === 0;
      ctx.beginPath();
      filamentPath(ctx, sheet, u, clock, phase, w, h, mobile);
      ctx.strokeStyle = glint ? gold : cyan;
      ctx.lineWidth = glint ? .9 : .46 + (index % 7 === 0 ? .29 : 0);
      // The fine structures stay subordinate to editorial text.
      ctx.globalAlpha = (.59 + .24 * (1 - Math.abs(u))) * (sheet === 1 ? .78 : 1);
      ctx.stroke();
    }
  }

  // One bright crease on each sheet acts as an orientation cue, not a particle.
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = .45;
  ctx.strokeStyle = 'rgba(197, 251, 251, .55)';
  ctx.lineWidth = mobile ? .7 : 1;
  for (let sheet = 0; sheet < 3; sheet++) {
    ctx.beginPath();
    filamentPath(ctx, sheet, .015, clock, phase, w, h, mobile);
    ctx.stroke();
  }
  ctx.restore();
}
