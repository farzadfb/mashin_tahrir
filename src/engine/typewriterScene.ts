import type {
  InkColorId,
  MetalFinish,
  PaperTheme,
  TypewriterFontId,
  TypewriterSettings,
} from '../types/typewriter';

export interface SceneAssets {
  paperCream: HTMLImageElement | null;
  paperParchment: HTMLImageElement | null;
  deskBackdrop: HTMLImageElement | null;
}

export interface ActiveStrike {
  armIndex: number;
  char: string;
  startTime: number;
  duration: number;
}

export interface TypewriterRenderState {
  text: string;
  settings: TypewriterSettings;
  activeStrikes: ActiveStrike[];
  carriageReturnAnim: number; // 0..1 decaying spring after Enter
  bellFlash: number; // 0..1 brief visual pulse near margin
  smoothCarriageX: number; // smoothed carriage X offset in px
  smoothScrollLine: number; // smoothed vertical line scroll
  cursorVisible: boolean;
  isFocused: boolean;
  nowMs: number;
}

export const PAPER_TEXTURE_URLS = {
  paperCream: '/src/assets/images/paper_cotton_cream_1795663173331.jpg',
  paperParchment: '/src/assets/images/paper_parchment_aged_1795663172040.jpg',
  deskBackdrop: '/src/assets/images/desk_industrial_dark_1795663173485.jpg',
};

let cachedAssets: SceneAssets | null = null;

export function loadSceneAssets(onLoaded?: () => void): SceneAssets {
  if (cachedAssets) return cachedAssets;
  const assets: SceneAssets = {
    paperCream: null,
    paperParchment: null,
    deskBackdrop: null,
  };
  cachedAssets = assets;

  const loadImg = (url: string, assign: (img: HTMLImageElement) => void) => {
    const img = new Image();
    img.onload = () => {
      assign(img);
      onLoaded?.();
    };
    img.src = url;
  };

  loadImg(PAPER_TEXTURE_URLS.paperCream, (img) => {
    assets.paperCream = img;
  });
  loadImg(PAPER_TEXTURE_URLS.paperParchment, (img) => {
    assets.paperParchment = img;
  });
  loadImg(PAPER_TEXTURE_URLS.deskBackdrop, (img) => {
    assets.deskBackdrop = img;
  });

  return assets;
}

export function getFontFamilyCss(fontId: TypewriterFontId): string {
  switch (fontId) {
    case 'courier-prime':
      return '"Courier Prime", "Vazirmatn", monospace';
    case 'special-elite':
      return '"Special Elite", "Vazirmatn", monospace';
    case 'cutive-mono':
      return '"Cutive Mono", "Vazirmatn", monospace';
    case 'persian-mono':
    default:
      return '"Vazirmatn", "Courier Prime", monospace';
  }
}

export function getInkColorHex(inkColor: InkColorId): string {
  switch (inkColor) {
    case 'navy':
      return '#1a2742';
    case 'crimson':
      return '#7c1f24';
    case 'sepia':
      return '#3e2d20';
    case 'charcoal':
    default:
      return '#1c1a18';
  }
}

export function isRtlText(line: string, defaultLang: 'fa' | 'en'): boolean {
  const rtlMatch = /[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]/.test(line);
  if (rtlMatch) return true;
  const ltrMatch = /[A-Za-z]/.test(line);
  if (ltrMatch) return false;
  return defaultLang === 'fa';
}

export function charToArmIndex(char: string, totalArms = 33): number {
  if (!char) return Math.floor(totalArms / 2);
  const code = char.charCodeAt(0);
  // Spread Persian & Latin characters realistically across the basket
  const hash = (code * 37 + (code >> 3) * 13) % totalArms;
  return Math.max(0, Math.min(totalArms - 1, hash));
}

interface ArmScratch {
  yRatio: number;
  len: number;
  angle: number;
  alpha: number;
}

interface ArmVisualMeta {
  tintOffset: number;
  oilOpacity: number;
  wearDarkness: number;
  scratches: ArmScratch[];
}

const ARM_COUNT = 33;
const ARM_META: ArmVisualMeta[] = Array.from({ length: ARM_COUNT }, (_, idx) => {
  const seed = (idx * 73 + 19) % 100;
  const scratches: ArmScratch[] = Array.from({ length: 4 }, (__, sIdx) => {
    const sSeed = ((idx + 1) * (sIdx + 3) * 41) % 100;
    return {
      yRatio: 0.18 + (sSeed % 62) / 100,
      len: 5 + (sSeed % 12),
      angle: ((sSeed % 40) - 20) * 0.025,
      alpha: 0.14 + (sSeed % 22) / 100,
    };
  });
  return {
    tintOffset: ((seed % 24) - 12),
    oilOpacity: 0.18 + (seed % 32) / 100,
    wearDarkness: 0.1 + (seed % 25) / 100,
    scratches,
  };
});

function getPaperBaseColor(theme: PaperTheme): { bg: string; edge: string; shadow: string } {
  switch (theme) {
    case 'aged-parchment':
      return { bg: '#e8dcc3', edge: '#cbb792', shadow: '#b39d76' };
    case 'smooth-ivory':
      return { bg: '#f5f1e6', edge: '#ddd6c5', shadow: '#c4bca9' };
    case 'archive-gray':
      return { bg: '#e6e4de', edge: '#c9c6be', shadow: '#b0ada4' };
    case 'cream-cotton':
    default:
      return { bg: '#f1eadb', edge: '#d8ceb9', shadow: '#bfb39b' };
  }
}

function getMetalPalette(finish: MetalFinish) {
  switch (finish) {
    case 'gunmetal-iron':
      return {
        armBase: [68, 72, 78],
        armHighlight: '#8e959f',
        armDark: '#26292e',
        bailLight: '#6b7078',
        bailDark: '#23262b',
        guideMain: '#4d5259',
        guideEdge: '#8a919b',
        screwHead: '#767c85',
        brassAccent: '#8f7b58',
      };
    case 'brass-steel':
      return {
        armBase: [112, 114, 116],
        armHighlight: '#d2d5d8',
        armDark: '#414346',
        bailLight: '#b99d6b',
        bailDark: '#4f3f24',
        guideMain: '#9d8151',
        guideEdge: '#d4ba85',
        screwHead: '#c6a567',
        brassAccent: '#c6a567',
      };
    case 'steel-aged':
    default:
      return {
        armBase: [106, 110, 115],
        armHighlight: '#c7ccd1',
        armDark: '#36393e',
        bailLight: '#9ca2a9',
        bailDark: '#3d4147',
        guideMain: '#767c84',
        guideEdge: '#b8bec5',
        screwHead: '#9aa0a7',
        brassAccent: '#9b8255',
      };
  }
}

export interface WrappedLayout {
  lines: Array<{ text: string; isRtl: boolean }>;
  cursorLine: number;
  cursorWidthPx: number;
  isCurrentRtl: boolean;
}

export function wrapDocumentLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxLineWidthPx: number,
  fontCss: string,
  defaultLang: 'fa' | 'en'
): WrappedLayout {
  ctx.save();
  ctx.font = fontCss;
  const rawParagraphs = text.split('\n');
  const lines: Array<{ text: string; isRtl: boolean }> = [];

  for (let p = 0; p < rawParagraphs.length; p++) {
    const para = rawParagraphs[p];
    const rtl = isRtlText(para, defaultLang);
    if (para.length === 0) {
      lines.push({ text: '', isRtl: rtl });
      continue;
    }

    const tokens = para.split(/( +)/);
    let current = '';

    for (const token of tokens) {
      const candidate = current + token;
      if (ctx.measureText(candidate).width <= maxLineWidthPx || current === '') {
        if (ctx.measureText(candidate).width > maxLineWidthPx && current === '') {
          // Hard split very long unbroken word
          let chunk = '';
          for (const ch of token) {
            if (ctx.measureText(chunk + ch).width > maxLineWidthPx && chunk.length > 0) {
              lines.push({ text: chunk, isRtl: rtl });
              chunk = ch;
            } else {
              chunk += ch;
            }
          }
          current = chunk;
        } else {
          current = candidate;
        }
      } else {
        lines.push({ text: current.trimEnd(), isRtl: rtl });
        current = token.trimStart();
      }
    }
    lines.push({ text: current, isRtl: rtl });
  }

  if (lines.length === 0) {
    lines.push({ text: '', isRtl: defaultLang === 'fa' });
  }

  const lastIdx = lines.length - 1;
  const lastLine = lines[lastIdx];
  const cursorWidthPx = ctx.measureText(lastLine.text).width;
  ctx.restore();

  return {
    lines,
    cursorLine: lastIdx,
    cursorWidthPx,
    isCurrentRtl: lastLine.isRtl,
  };
}

export function renderTypewriterFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  state: TypewriterRenderState,
  assets: SceneAssets
): { targetCarriageX: number; targetScrollLine: number; nearMargin: boolean } {
  const { settings, nowMs } = state;
  const scale = Math.min(width / 960, height / 680);
  const effectiveScale = Math.max(0.48, Math.min(2.4, scale));
  const strikeCenterX = width * 0.5;
  // Position strike zone around 56% down so paper sits clearly above & mechanical basket sits cleanly below
  const strikeY = height * 0.56;

  // Impact vibration calculation when any arm is at peak strike (t in 0.28..0.44)
  let impactShakeX = 0;
  let impactShakeY = 0;
  let maxRibbonLift = 0;

  for (const strike of state.activeStrikes) {
    const p = (nowMs - strike.startTime) / strike.duration;
    if (p >= 0 && p <= 1) {
      // Ribbon lifts before and during strike
      if (p < 0.34) {
        maxRibbonLift = Math.max(maxRibbonLift, Math.sin((p / 0.34) * (Math.PI / 2)));
      } else if (p < 0.65) {
        maxRibbonLift = Math.max(maxRibbonLift, 1 - (p - 0.34) / 0.31);
      }
      // Micro mechanical jolt right at impact
      if (p >= 0.3 && p <= 0.48) {
        const joltDecay = Math.sin(((p - 0.3) / 0.18) * Math.PI);
        impactShakeY += joltDecay * 1.6 * effectiveScale;
        impactShakeX += Math.sin(p * 85) * 0.65 * effectiveScale * joltDecay;
      }
    }
  }

  // 1. DESK / WORKBENCH BACKDROP
  ctx.save();
  ctx.fillStyle = settings.nightMode ? '#090807' : '#151311';
  ctx.fillRect(0, 0, width, height);

  if (assets.deskBackdrop && assets.deskBackdrop.complete && assets.deskBackdrop.naturalWidth > 0) {
    ctx.save();
    ctx.globalAlpha = settings.nightMode ? 0.35 : 0.62;
    const imgRatio = assets.deskBackdrop.naturalWidth / assets.deskBackdrop.naturalHeight;
    const canvasRatio = width / height;
    let dw = width;
    let dh = height;
    if (canvasRatio > imgRatio) {
      dh = width / imgRatio;
    } else {
      dw = height * imgRatio;
    }
    ctx.drawImage(assets.deskBackdrop, (width - dw) / 2, (height - dh) / 2, dw, dh);
    ctx.restore();
  }

  // Moody upper-left lamp & vignette
  const bgVignette = ctx.createRadialGradient(
    width * 0.34,
    height * 0.26,
    width * 0.08,
    width * 0.5,
    height * 0.52,
    Math.max(width, height) * 0.78
  );
  if (settings.nightMode || settings.lightingPreset === 'night-study') {
    bgVignette.addColorStop(0, `rgba(255, 200, 120, ${0.14 * settings.lightIntensity})`);
    bgVignette.addColorStop(0.55, 'rgba(12, 10, 8, 0.78)');
    bgVignette.addColorStop(1, 'rgba(4, 3, 3, 0.96)');
  } else {
    bgVignette.addColorStop(0, `rgba(255, 232, 198, ${0.12 * settings.lightIntensity})`);
    bgVignette.addColorStop(0.65, 'rgba(18, 16, 14, 0.55)');
    bgVignette.addColorStop(1, 'rgba(8, 7, 6, 0.88)');
  }
  ctx.fillStyle = bgVignette;
  ctx.fillRect(0, 0, width, height);

  // Compute paper metrics & line wrapping
  const paperWidth = Math.min(width * 0.86, 680 * effectiveScale);
  const paperMarginPx = Math.max(22, settings.paperMargin * effectiveScale);
  const maxTextWidth = Math.max(140, paperWidth - paperMarginPx * 2);
  const fontSizePx = Math.max(13, settings.fontSize * effectiveScale);
  const lineHeightPx = fontSizePx * settings.lineHeight;
  const fontCss = `${fontSizePx}px ${getFontFamilyCss(settings.fontId)}`;

  const layout = wrapDocumentLines(ctx, state.text, maxTextWidth, fontCss, settings.language);
  const nearMargin = layout.cursorWidthPx > maxTextWidth * 0.86;

  // Target carriage offset so active cursor X lands directly at strikeCenterX!
  // On paper: left edge of paper is paperLeft; right edge is paperLeft + paperWidth.
  // For RTL: text starts at paperWidth - paperMarginPx and moves left by cursorWidthPx.
  // So cursor offset from paper center = (paperWidth/2 - paperMarginPx - cursorWidthPx)
  // Thus to keep cursor at strikeCenterX, carriageOffsetX = -cursorOffsetFromPaperCenter!
  let cursorOffsetFromPaperCenter: number;
  if (layout.isCurrentRtl) {
    cursorOffsetFromPaperCenter = paperWidth / 2 - paperMarginPx - layout.cursorWidthPx;
  } else {
    cursorOffsetFromPaperCenter = -paperWidth / 2 + paperMarginPx + layout.cursorWidthPx;
  }
  const targetCarriageX = -cursorOffsetFromPaperCenter;
  const targetScrollLine = layout.cursorLine;

  const carriageX = strikeCenterX + state.smoothCarriageX + impactShakeX + state.carriageReturnAnim * 14 * effectiveScale;
  const carriageY = strikeY + impactShakeY;

  const metal = getMetalPalette(settings.metalFinish);

  // 2. REAR CARRIAGE RAIL & MECHANISM HOUSING (Behind Paper & Platen)
  const railWidth = Math.max(width * 0.96, paperWidth + 240 * effectiveScale);
  const railLeft = carriageX - railWidth / 2;
  const railTop = carriageY - 38 * effectiveScale;

  // Steel rear carriage frame bar
  const rearBarGrad = ctx.createLinearGradient(0, railTop - 16 * effectiveScale, 0, railTop + 56 * effectiveScale);
  rearBarGrad.addColorStop(0, '#3a3d42');
  rearBarGrad.addColorStop(0.35, '#25272b');
  rearBarGrad.addColorStop(1, '#141518');
  ctx.fillStyle = rearBarGrad;
  ctx.fillRect(railLeft, railTop - 10 * effectiveScale, railWidth, 62 * effectiveScale);

  // Machined notched escapement rack teeth along the rail
  ctx.save();
  ctx.fillStyle = '#5f656d';
  const toothStep = 10 * effectiveScale;
  for (let tx = railLeft + 18 * effectiveScale; tx < railLeft + railWidth - 18 * effectiveScale; tx += toothStep) {
    ctx.fillRect(tx, railTop + 44 * effectiveScale, 4.5 * effectiveScale, 5 * effectiveScale);
  }
  ctx.restore();

  // Polished-yet-worn chrome carriage rail rod
  const rodGrad = ctx.createLinearGradient(0, carriageY + 26 * effectiveScale, 0, carriageY + 38 * effectiveScale);
  rodGrad.addColorStop(0, '#2a2c30');
  rodGrad.addColorStop(0.28, metal.bailLight);
  rodGrad.addColorStop(0.55, '#d5dade');
  rodGrad.addColorStop(0.85, '#464a50');
  rodGrad.addColorStop(1, '#1a1c1f');
  ctx.fillStyle = rodGrad;
  ctx.fillRect(0, carriageY + 28 * effectiveScale, width, 11 * effectiveScale);

  // 3. VULCANIZED RUBBER PLATEN ROLLER (Behind Paper)
  const platenWidth = paperWidth + 88 * effectiveScale;
  const platenLeft = carriageX - platenWidth / 2;
  const platenTop = carriageY - 22 * effectiveScale;
  const platenHeight = 46 * effectiveScale;

  // End metal collars on platen
  const collarW = 24 * effectiveScale;
  const collarGrad = ctx.createLinearGradient(0, platenTop, 0, platenTop + platenHeight);
  collarGrad.addColorStop(0, '#5a5f66');
  collarGrad.addColorStop(0.3, '#c8cdd3');
  collarGrad.addColorStop(0.7, '#4c5157');
  collarGrad.addColorStop(1, '#202226');
  ctx.fillStyle = collarGrad;
  ctx.fillRect(platenLeft - collarW, platenTop + 2 * effectiveScale, collarW, platenHeight - 4 * effectiveScale);
  ctx.fillRect(platenLeft + platenWidth, platenTop + 2 * effectiveScale, collarW, platenHeight - 4 * effectiveScale);

  // Rubber platen cylinder
  const platenGrad = ctx.createLinearGradient(0, platenTop, 0, platenTop + platenHeight);
  platenGrad.addColorStop(0, '#19191b');
  platenGrad.addColorStop(0.24, '#36363a');
  platenGrad.addColorStop(0.45, '#27272a');
  platenGrad.addColorStop(0.82, '#151517');
  platenGrad.addColorStop(1, '#0b0b0d');
  ctx.fillStyle = platenGrad;
  ctx.beginPath();
  ctx.roundRect(platenLeft, platenTop, platenWidth, platenHeight, 4 * effectiveScale);
  ctx.fill();

  // Horizontal micro-grooves on rubber platen
  ctx.strokeStyle = 'rgba(255,255,255,0.04)';
  ctx.lineWidth = 1;
  for (let gy = platenTop + 5 * effectiveScale; gy < platenTop + platenHeight - 4 * effectiveScale; gy += 4 * effectiveScale) {
    ctx.beginPath();
    ctx.moveTo(platenLeft + 4, gy);
    ctx.lineTo(platenLeft + platenWidth - 4, gy);
    ctx.stroke();
  }

  // 4. THE PAPER SHEET (Sliding with carriage, feeding upward on lines)
  const paperLeft = carriageX - paperWidth / 2;
  const paperBottom = carriageY + 10 * effectiveScale;
  const paperTop = -40; // Extends above viewport top like a real inserted sheet
  const paperHeight = paperBottom - paperTop;
  const paperPalette = getPaperBaseColor(settings.paperTheme);

  ctx.save();
  // Drop shadow of paper onto platen
  ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
  ctx.shadowBlur = 14 * effectiveScale;
  ctx.shadowOffsetY = 4 * effectiveScale;
  ctx.fillStyle = paperPalette.bg;
  ctx.fillRect(paperLeft, paperTop, paperWidth, paperHeight);
  ctx.restore();

  // Clip inside paper boundaries
  ctx.save();
  ctx.beginPath();
  ctx.rect(paperLeft, paperTop, paperWidth, paperHeight);
  ctx.clip();

  // Optional photographic cotton/parchment paper texture overlay (center crop to exclude desk border)
  if (settings.paperTextured) {
    const texImg =
      settings.paperTheme === 'aged-parchment'
        ? assets.paperParchment
        : assets.paperCream;
    if (texImg && texImg.complete && texImg.naturalWidth > 0) {
      ctx.save();
      ctx.globalAlpha = settings.paperTheme === 'smooth-ivory' ? 0.16 : 0.42;
      ctx.globalCompositeOperation = 'multiply';
      const cropX = texImg.naturalWidth * 0.1;
      const cropY = texImg.naturalHeight * 0.08;
      const cropW = texImg.naturalWidth * 0.8;
      const cropH = texImg.naturalHeight * 0.84;
      ctx.drawImage(texImg, cropX, cropY, cropW, cropH, paperLeft, 0, paperWidth, Math.max(height * 0.72, paperWidth * 1.25));
      ctx.restore();
    }
  }

  // Subtle paper platen curve shading at bottom where paper wraps around cylinder
  const wrapGrad = ctx.createLinearGradient(0, paperBottom - 44 * effectiveScale, 0, paperBottom);
  wrapGrad.addColorStop(0, 'rgba(0,0,0,0)');
  wrapGrad.addColorStop(0.7, 'rgba(30,24,18,0.08)');
  wrapGrad.addColorStop(1, 'rgba(20,16,12,0.28)');
  ctx.fillStyle = wrapGrad;
  ctx.fillRect(paperLeft, paperBottom - 44 * effectiveScale, paperWidth, 44 * effectiveScale);

  // Left & Right natural edge wear shadow
  const sideGradL = ctx.createLinearGradient(paperLeft, 0, paperLeft + 18 * effectiveScale, 0);
  sideGradL.addColorStop(0, 'rgba(60, 48, 32, 0.18)');
  sideGradL.addColorStop(1, 'rgba(60, 48, 32, 0)');
  ctx.fillStyle = sideGradL;
  ctx.fillRect(paperLeft, paperTop, 18 * effectiveScale, paperHeight);

  const sideGradR = ctx.createLinearGradient(paperLeft + paperWidth - 18 * effectiveScale, 0, paperLeft + paperWidth, 0);
  sideGradR.addColorStop(0, 'rgba(60, 48, 32, 0)');
  sideGradR.addColorStop(1, 'rgba(60, 48, 32, 0.18)');
  ctx.fillStyle = sideGradR;
  ctx.fillRect(paperLeft + paperWidth - 18 * effectiveScale, paperTop, 18 * effectiveScale, paperHeight);

  // Subtle upper-left studio light gradient across paper
  const paperLight = ctx.createLinearGradient(paperLeft, 0, paperLeft + paperWidth, paperBottom);
  paperLight.addColorStop(0, `rgba(255, 248, 232, ${0.22 * settings.lightIntensity})`);
  paperLight.addColorStop(0.55, 'rgba(255, 255, 255, 0)');
  paperLight.addColorStop(1, 'rgba(0, 0, 0, 0.12)');
  ctx.fillStyle = paperLight;
  ctx.fillRect(paperLeft, paperTop, paperWidth, paperHeight);

  // 5. RENDER TYPED TEXT ON PAPER
  // Active line sits clearly above the V-guide & ribbon rest zone
  const activeBaselineY = carriageY - 14 * effectiveScale;
  const inkHex = getInkColorHex(settings.inkColor);
  ctx.font = fontCss;
  ctx.textBaseline = 'alphabetic';

  for (let i = 0; i < layout.lines.length; i++) {
    const lineObj = layout.lines[i];
    const lineDiff = i - state.smoothScrollLine;
    const y = activeBaselineY + lineDiff * lineHeightPx;
    if (y < -40 || y > paperBottom + 20) continue;

    // Slight mechanical vertical misalignment per line
    const lineJitterY = settings.irregularInk ? (((i * 19) % 5) - 2) * 0.35 : 0;

    ctx.save();
    ctx.fillStyle = inkHex;
    ctx.globalAlpha = settings.inkOpacity;
    ctx.direction = lineObj.isRtl ? 'rtl' : 'ltr';
    ctx.textAlign = lineObj.isRtl ? 'right' : 'left';
    const xPos = lineObj.isRtl ? paperLeft + paperWidth - paperMarginPx : paperLeft + paperMarginPx;

    // Mechanical ink double-stamp micro-bleed for vintage feel
    if (settings.irregularInk) {
      ctx.save();
      ctx.globalAlpha = settings.inkOpacity * 0.22;
      ctx.fillText(lineObj.text, xPos + 0.55, y + lineJitterY + 0.4);
      ctx.restore();
    }
    ctx.fillText(lineObj.text, xPos, y + lineJitterY);
    ctx.restore();
  }

  // Subtle mechanical print-target cursor indicator on paper
  if (state.cursorVisible && state.isFocused) {
    ctx.save();
    ctx.strokeStyle = nearMargin ? '#b43c2a' : 'rgba(92, 74, 52, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(strikeCenterX, activeBaselineY + 4 * effectiveScale);
    ctx.lineTo(strikeCenterX, activeBaselineY - fontSizePx * 0.82);
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore(); // End paper clip

  // 6. METAL PAPER BAIL (قطعه فلزی نگهدارنده کاغذ در بخش بالایی با بازوهای کناری)
  const bailY = Math.max(14 * effectiveScale, Math.min(carriageY - 145 * effectiveScale, height * 0.14));
  const bailLeft = paperLeft - 24 * effectiveScale;
  const bailW = paperWidth + 48 * effectiveScale;
  const bailH = 6.5 * effectiveScale;

  // Side support arms connecting bail down to carriage frame (outside paper margins so text is untouched)
  ctx.save();
  ctx.strokeStyle = metal.bailDark;
  ctx.lineWidth = 4 * effectiveScale;
  ctx.beginPath();
  ctx.moveTo(bailLeft + 6 * effectiveScale, bailY + bailH * 0.5);
  ctx.lineTo(bailLeft + 6 * effectiveScale, carriageY + 8 * effectiveScale);
  ctx.moveTo(bailLeft + bailW - 6 * effectiveScale, bailY + bailH * 0.5);
  ctx.lineTo(bailLeft + bailW - 6 * effectiveScale, carriageY + 8 * effectiveScale);
  ctx.stroke();
  ctx.restore();

  // Soft shadow cast by paper bail onto the paper below
  ctx.save();
  ctx.fillStyle = 'rgba(18, 14, 10, 0.22)';
  ctx.fillRect(bailLeft + 6 * effectiveScale, bailY + bailH, bailW - 12 * effectiveScale, 4 * effectiveScale);
  ctx.restore();

  // Worn steel bail rod
  const bailGrad = ctx.createLinearGradient(0, bailY, 0, bailY + bailH);
  bailGrad.addColorStop(0, metal.bailDark);
  bailGrad.addColorStop(0.32, metal.bailLight);
  bailGrad.addColorStop(0.55, '#dfe3e7');
  bailGrad.addColorStop(0.85, metal.bailDark);
  bailGrad.addColorStop(1, '#1a1c1e');
  ctx.fillStyle = bailGrad;
  ctx.beginPath();
  ctx.roundRect(bailLeft, bailY, bailW, bailH, 2.5 * effectiveScale);
  ctx.fill();

  // Paper bail calibration scale ticks
  ctx.save();
  ctx.strokeStyle = 'rgba(20, 20, 22, 0.42)';
  ctx.lineWidth = 1;
  for (let rx = paperLeft + 14 * effectiveScale; rx < paperLeft + paperWidth - 14 * effectiveScale; rx += 12 * effectiveScale) {
    ctx.beginPath();
    ctx.moveTo(rx, bailY + 1.5 * effectiveScale);
    ctx.lineTo(rx, bailY + bailH - 1.5 * effectiveScale);
    ctx.stroke();
  }
  ctx.restore();

  // Two knurled rubber/brass bail rollers gripping the paper
  const rollerPositions = [paperLeft + paperWidth * 0.24, paperLeft + paperWidth * 0.76];
  for (const rX of rollerPositions) {
    const rw = 26 * effectiveScale;
    const rh = 16 * effectiveScale;
    const rTop = bailY - 4 * effectiveScale;
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.45)';
    ctx.shadowBlur = 4;
    ctx.shadowOffsetY = 2;
    ctx.fillStyle = '#202124';
    ctx.beginPath();
    ctx.roundRect(rX - rw / 2, rTop, rw, rh, 3 * effectiveScale);
    ctx.fill();
    ctx.restore();

    // Knurled grip lines + brass retaining clip
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 1;
    for (let kx = rX - rw / 2 + 4; kx < rX + rw / 2 - 3; kx += 3 * effectiveScale) {
      ctx.beginPath();
      ctx.moveTo(kx, rTop + 2);
      ctx.lineTo(kx, rTop + rh - 2);
      ctx.stroke();
    }
    ctx.fillStyle = metal.brassAccent;
    ctx.fillRect(rX - rw / 2 - 4 * effectiveScale, bailY - 1 * effectiveScale, 4 * effectiveScale, bailH + 2 * effectiveScale);
    ctx.fillRect(rX + rw / 2, bailY - 1 * effectiveScale, 4 * effectiveScale, bailH + 2 * effectiveScale);
  }

  // 7. LOWER MECHANICAL ASSEMBLY & SEGMENT BASKET (بازوهای مکانیکی فلزی زیر ناحیه تایپ)
  const basketTopY = carriageY + 46 * effectiveScale;
  const availableBasketH = Math.max(70 * effectiveScale, height - basketTopY);
  const restOuterRadius = Math.max(
    64 * effectiveScale,
    Math.min(availableBasketH * 0.92, 340 * effectiveScale)
  );
  const segArcRadius = restOuterRadius * 0.5;
  const basketOriginY = basketTopY + restOuterRadius + impactShakeY * 0.35;

  // Dark recessed cavity beneath the carriage for the typebar basket
  const cavityGrad = ctx.createLinearGradient(0, carriageY + 34 * effectiveScale, 0, height);
  cavityGrad.addColorStop(0, '#09090a');
  cavityGrad.addColorStop(0.25, '#121315');
  cavityGrad.addColorStop(1, '#080809');
  ctx.fillStyle = cavityGrad;
  ctx.fillRect(0, carriageY + 36 * effectiveScale, width, height - (carriageY + 36 * effectiveScale));

  // Slotted segment arc (کمربند فولادی شیاردار نگهدارنده بازوها)
  ctx.save();
  ctx.beginPath();
  ctx.arc(strikeCenterX, basketOriginY, segArcRadius + 16 * effectiveScale, Math.PI * 1.12, Math.PI * 1.88);
  ctx.arc(strikeCenterX, basketOriginY, segArcRadius - 14 * effectiveScale, Math.PI * 1.88, Math.PI * 1.12, true);
  ctx.closePath();
  const segGrad = ctx.createRadialGradient(
    strikeCenterX - 30 * effectiveScale,
    basketOriginY - segArcRadius,
    20,
    strikeCenterX,
    basketOriginY,
    segArcRadius + 40
  );
  segGrad.addColorStop(0, metal.guideEdge);
  segGrad.addColorStop(0.5, metal.guideMain);
  segGrad.addColorStop(1, '#25272b');
  ctx.fillStyle = segGrad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.65)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Oil/grease darkening along segment slot curve
  ctx.beginPath();
  ctx.arc(strikeCenterX, basketOriginY, segArcRadius, Math.PI * 1.14, Math.PI * 1.86);
  ctx.strokeStyle = 'rgba(12, 10, 8, 0.65)';
  ctx.lineWidth = 7 * effectiveScale;
  ctx.stroke();
  ctx.restore();

  // INK RIBBON & VIBRATOR FORK (نوار جوهر دو رنگ — در حالت استراحت پایین‌تر از خط تایپ قرار می‌گیرد)
  const ribbonLiftOffset = maxRibbonLift * 15 * effectiveScale;
  const ribbonY = carriageY + 8 * effectiveScale - ribbonLiftOffset;
  const ribbonSpan = 165 * effectiveScale;

  // Silk ribbon strip running horizontally into the center vibrator
  ctx.save();
  ctx.fillStyle = '#1b1a1c';
  ctx.fillRect(strikeCenterX - ribbonSpan, ribbonY, ribbonSpan * 2, 7.5 * effectiveScale);
  // Subtle red lower half of classic two-tone typewriter ribbon
  ctx.fillStyle = '#4e1d1e';
  ctx.fillRect(strikeCenterX - ribbonSpan, ribbonY + 7.5 * effectiveScale, ribbonSpan * 2, 4.5 * effectiveScale);
  // Subtle woven silk fabric sheen
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(strikeCenterX - ribbonSpan, ribbonY + 1.5);
  ctx.lineTo(strikeCenterX + ribbonSpan, ribbonY + 1.5);
  ctx.stroke();
  ctx.restore();

  // Ribbon Vibrator Metal Fork (moves up with ribbon)
  ctx.save();
  ctx.fillStyle = metal.guideMain;
  ctx.strokeStyle = '#1f2124';
  ctx.lineWidth = 1.2;
  const forkW = 14 * effectiveScale;
  ctx.beginPath();
  ctx.moveTo(strikeCenterX - forkW, ribbonY - 2 * effectiveScale);
  ctx.lineTo(strikeCenterX - forkW * 0.65, ribbonY + 26 * effectiveScale);
  ctx.lineTo(strikeCenterX - forkW * 0.32, ribbonY + 26 * effectiveScale);
  ctx.lineTo(strikeCenterX - forkW * 0.45, ribbonY + 3 * effectiveScale);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(strikeCenterX + forkW, ribbonY - 2 * effectiveScale);
  ctx.lineTo(strikeCenterX + forkW * 0.65, ribbonY + 26 * effectiveScale);
  ctx.lineTo(strikeCenterX + forkW * 0.32, ribbonY + 26 * effectiveScale);
  ctx.lineTo(strikeCenterX + forkW * 0.45, ribbonY + 3 * effectiveScale);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // V-SHAPED TYPE GUIDE (شیار V شکل پایین‌تر از خط فعال تا حروف کاملاً واضح باشند)
  const guideTopY = carriageY + 4 * effectiveScale;
  const guideBottomY = carriageY + 38 * effectiveScale;
  ctx.save();
  const guideGrad = ctx.createLinearGradient(strikeCenterX - 36 * effectiveScale, guideTopY, strikeCenterX + 36 * effectiveScale, guideBottomY);
  guideGrad.addColorStop(0, metal.guideEdge);
  guideGrad.addColorStop(0.5, metal.guideMain);
  guideGrad.addColorStop(1, metal.armDark);
  ctx.fillStyle = guideGrad;
  ctx.strokeStyle = '#141517';
  ctx.lineWidth = 1.5;

  // Left jaw of V-guide
  ctx.beginPath();
  ctx.moveTo(strikeCenterX - 34 * effectiveScale, guideBottomY);
  ctx.lineTo(strikeCenterX - 24 * effectiveScale, guideTopY);
  ctx.lineTo(strikeCenterX - 11 * effectiveScale, guideTopY);
  ctx.lineTo(strikeCenterX - 6 * effectiveScale, guideTopY + 18 * effectiveScale);
  ctx.lineTo(strikeCenterX - 9 * effectiveScale, guideBottomY);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Right jaw of V-guide
  ctx.beginPath();
  ctx.moveTo(strikeCenterX + 34 * effectiveScale, guideBottomY);
  ctx.lineTo(strikeCenterX + 24 * effectiveScale, guideTopY);
  ctx.lineTo(strikeCenterX + 11 * effectiveScale, guideTopY);
  ctx.lineTo(strikeCenterX + 6 * effectiveScale, guideTopY + 18 * effectiveScale);
  ctx.lineTo(strikeCenterX + 9 * effectiveScale, guideBottomY);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Polished wear marks inside V-notch from thousands of impacts
  ctx.strokeStyle = 'rgba(240, 244, 248, 0.55)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(strikeCenterX - 10 * effectiveScale, guideTopY + 2 * effectiveScale);
  ctx.lineTo(strikeCenterX - 6.5 * effectiveScale, guideTopY + 18 * effectiveScale);
  ctx.moveTo(strikeCenterX + 10 * effectiveScale, guideTopY + 2 * effectiveScale);
  ctx.lineTo(strikeCenterX + 6.5 * effectiveScale, guideTopY + 18 * effectiveScale);
  ctx.stroke();

  // Slotted machine screws on the V-guide base
  drawMachineScrew(ctx, strikeCenterX - 22 * effectiveScale, guideBottomY - 9 * effectiveScale, 4.2 * effectiveScale, metal.screwHead, 0.4);
  drawMachineScrew(ctx, strikeCenterX + 22 * effectiveScale, guideBottomY - 9 * effectiveScale, 4.2 * effectiveScale, metal.screwHead, -0.7);
  ctx.restore();

  // 8. DRAW RESTING & SWINGING TYPEBARS (بازوهای مکانیکی با خراش، روغن، فنر و حرکت سه‌بعدی)
  // Compute active progress per arm
  const armProgress = new Map<number, { progress: number; char: string }>();
  for (const s of state.activeStrikes) {
    const p = (nowMs - s.startTime) / s.duration;
    if (p >= 0 && p <= 1) {
      const existing = armProgress.get(s.armIndex);
      if (!existing || p < existing.progress) {
        armProgress.set(s.armIndex, { progress: p, char: s.char });
      }
    }
  }

  // First draw all resting arms (left to right, outer to inner for natural overlap)
  const drawOrder: number[] = [];
  for (let i = 0; i < Math.floor(ARM_COUNT / 2); i++) {
    drawOrder.push(i);
    drawOrder.push(ARM_COUNT - 1 - i);
  }
  if (ARM_COUNT % 2 === 1) drawOrder.push(Math.floor(ARM_COUNT / 2));

  const pivotRadius = segArcRadius;

  // Draw resting arms first (strictly inside lower basket below carriage rail), then active swinging arms on top!
  for (const armIdx of drawOrder) {
    if (armProgress.has(armIdx)) continue;
    const norm = armIdx / (ARM_COUNT - 1) - 0.5; // -0.5 .. +0.5
    const angle = -Math.PI / 2 + norm * (Math.PI * 0.74); // Fan arc
    drawTypebarArm(ctx, {
      armIdx,
      angle,
      swingT: 0,
      pivotRadius,
      armLength: restOuterRadius - pivotRadius,
      originX: strikeCenterX,
      originY: basketOriginY,
      targetX: strikeCenterX,
      targetY: activeBaselineY - 2 * effectiveScale,
      scale: effectiveScale,
      metal,
      lightIntensity: settings.lightIntensity,
      nightMode: settings.nightMode,
      char: '',
    });
  }

  // Now draw actively swinging typebars on top with motion & impact recoil
  for (const [armIdx, info] of armProgress.entries()) {
    const norm = armIdx / (ARM_COUNT - 1) - 0.5;
    const angle = -Math.PI / 2 + norm * (Math.PI * 0.74);
    // Ballistic curve: fast throw 0..0.34, slight impact bounce 0.34..0.46, crisp snap back 0.46..1.0
    let swingT = 0;
    const p = info.progress;
    if (p < 0.34) {
      const t = p / 0.34;
      swingT = 1 - Math.pow(1 - t, 3);
    } else if (p < 0.46) {
      const t = (p - 0.34) / 0.12;
      swingT = 1 - Math.sin(t * Math.PI) * 0.08;
    } else {
      const t = (p - 0.46) / 0.54;
      swingT = Math.max(0, 1 - t * t);
    }

    drawTypebarArm(ctx, {
      armIdx,
      angle,
      swingT,
      pivotRadius,
      armLength: restOuterRadius - pivotRadius,
      originX: strikeCenterX,
      originY: basketOriginY,
      targetX: strikeCenterX,
      targetY: activeBaselineY - 2 * effectiveScale,
      scale: effectiveScale,
      metal,
      lightIntensity: settings.lightIntensity,
      nightMode: settings.nightMode,
      char: info.char,
    });
  }

  // Segment basket retaining ring screws & springs
  ctx.save();
  const screwAngles = [-0.56, -0.28, 0, 0.28, 0.56];
  for (const sa of screwAngles) {
    const a = -Math.PI / 2 + sa * 1.1;
    const sx = strikeCenterX + Math.cos(a) * (segArcRadius + 10 * effectiveScale);
    const sy = basketOriginY + Math.sin(a) * (segArcRadius + 10 * effectiveScale);
    drawMachineScrew(ctx, sx, sy, 4.5 * effectiveScale, metal.screwHead, a + 0.5);
  }
  ctx.restore();

  // 9. WARM STUDY LAMP / CINEMATIC OVERLAY
  if (settings.nightMode || settings.lightingPreset === 'night-study' || settings.lightingPreset === 'warm-lamp') {
    const lampAlpha = settings.nightMode ? 0.34 : 0.16;
    const lampCone = ctx.createRadialGradient(
      strikeCenterX - width * 0.08,
      height * 0.22,
      20,
      strikeCenterX,
      strikeY,
      Math.max(width, height) * 0.65
    );
    lampCone.addColorStop(0, `rgba(255, 210, 145, ${lampAlpha * settings.lightIntensity})`);
    lampCone.addColorStop(0.55, 'rgba(255, 190, 110, 0.04)');
    lampCone.addColorStop(1, settings.nightMode ? 'rgba(4, 3, 2, 0.62)' : 'rgba(6, 5, 4, 0.28)');
    ctx.fillStyle = lampCone;
    ctx.fillRect(0, 0, width, height);
  }

  // Margin Bell brass gleam indicator if triggered
  if (state.bellFlash > 0.02) {
    ctx.save();
    ctx.fillStyle = `rgba(226, 174, 88, ${state.bellFlash * 0.35})`;
    ctx.beginPath();
    ctx.arc(strikeCenterX, carriageY - 12 * effectiveScale, 28 * effectiveScale, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();
  return { targetCarriageX, targetScrollLine, nearMargin };
}

function drawMachineScrew(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  headColor: string,
  slotAngle: number
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = '#181a1d';
  ctx.beginPath();
  ctx.arc(0, 0, r + 1.2, 0, Math.PI * 2);
  ctx.fill();

  const grad = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r);
  grad.addColorStop(0, '#dcdfe3');
  grad.addColorStop(0.65, headColor);
  grad.addColorStop(1, '#2b2d31');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();

  ctx.rotate(slotAngle);
  ctx.strokeStyle = '#111214';
  ctx.lineWidth = Math.max(1.2, r * 0.34);
  ctx.beginPath();
  ctx.moveTo(-r * 0.72, 0);
  ctx.lineTo(r * 0.72, 0);
  ctx.stroke();
  ctx.restore();
}

interface DrawArmParams {
  armIdx: number;
  angle: number;
  swingT: number; // 0 = resting in basket, 1 = striking platen
  pivotRadius: number;
  armLength: number;
  originX: number;
  originY: number;
  targetX: number;
  targetY: number;
  scale: number;
  metal: ReturnType<typeof getMetalPalette>;
  lightIntensity: number;
  nightMode: boolean;
  char: string;
}

function drawTypebarArm(ctx: CanvasRenderingContext2D, p: DrawArmParams) {
  const meta = ARM_META[p.armIdx % ARM_META.length];

  // Pivot sits on the segment arc
  const pivotX = p.originX + Math.cos(p.angle) * p.pivotRadius;
  const pivotY = p.originY + Math.sin(p.angle) * p.pivotRadius;

  // Resting tip sits further out along the fan angle
  const restTipX = p.originX + Math.cos(p.angle) * (p.pivotRadius + p.armLength);
  const restTipY = p.originY + Math.sin(p.angle) * (p.pivotRadius + p.armLength);

  // Interpolate tip in 3D foreshortened arc from resting basket up toward strike point
  const tipX = restTipX + (p.targetX - restTipX) * p.swingT;
  const arcLift = Math.sin(p.swingT * Math.PI) * 28 * p.scale;
  const tipY = restTipY + (p.targetY - restTipY) * p.swingT - arcLift;

  const dx = tipX - pivotX;
  const dy = tipY - pivotY;
  const currentLen = Math.hypot(dx, dy);
  const barAngle = Math.atan2(dy, dx);

  // Coiled miniature return spring near pivot inside basket
  ctx.save();
  const springAnchorX = p.originX + Math.cos(p.angle) * (p.pivotRadius - 14 * p.scale);
  const springAnchorY = p.originY + Math.sin(p.angle) * (p.pivotRadius - 14 * p.scale);
  ctx.strokeStyle = 'rgba(130, 136, 144, 0.45)';
  ctx.lineWidth = Math.max(0.8, 1.1 * p.scale);
  ctx.beginPath();
  ctx.moveTo(springAnchorX, springAnchorY);
  ctx.lineTo(pivotX, pivotY);
  ctx.stroke();
  ctx.restore();

  ctx.save();
  ctx.translate(pivotX, pivotY);
  ctx.rotate(barAngle);

  // Shadow when lifted above basket
  if (p.swingT > 0.05) {
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.65)';
    ctx.shadowBlur = 10 * p.scale * p.swingT;
    ctx.shadowOffsetX = 4 * p.scale * p.swingT;
    ctx.shadowOffsetY = 6 * p.scale * p.swingT;
    ctx.fillStyle = 'rgba(0,0,0,0.01)';
    ctx.fillRect(0, -3 * p.scale, currentLen, 6 * p.scale);
    ctx.restore();
  }

  // Individual weathered steel coloration per arm
  const [r, g, b] = p.metal.armBase;
  const armR = Math.max(25, Math.min(230, r + meta.tintOffset));
  const armG = Math.max(25, Math.min(230, g + meta.tintOffset));
  const armB = Math.max(25, Math.min(230, b + meta.tintOffset));

  const barThickness = (4.8 + p.swingT * 1.4) * p.scale;
  const barGrad = ctx.createLinearGradient(0, -barThickness, 0, barThickness);
  barGrad.addColorStop(0, `rgb(${armR + 48}, ${armG + 50}, ${armB + 54})`);
  barGrad.addColorStop(0.35, `rgb(${armR + 12}, ${armG + 12}, ${armB + 14})`);
  barGrad.addColorStop(0.75, `rgb(${armR - 28}, ${armG - 28}, ${armB - 28})`);
  barGrad.addColorStop(1, p.metal.armDark);

  // Tapered stamped steel typebar shaft
  ctx.fillStyle = barGrad;
  ctx.beginPath();
  ctx.moveTo(-4 * p.scale, -barThickness * 0.72);
  ctx.lineTo(currentLen - 14 * p.scale, -barThickness * 0.48);
  ctx.lineTo(currentLen - 14 * p.scale, barThickness * 0.48);
  ctx.lineTo(-4 * p.scale, barThickness * 0.72);
  ctx.closePath();
  ctx.fill();

  // Dark edge outline
  ctx.strokeStyle = 'rgba(10, 11, 13, 0.75)';
  ctx.lineWidth = 0.9;
  ctx.stroke();

  // Oil & grease darkening near fulcrum joint
  const oilGrad = ctx.createLinearGradient(0, 0, currentLen * 0.38, 0);
  oilGrad.addColorStop(0, `rgba(18, 14, 10, ${meta.oilOpacity + 0.25})`);
  oilGrad.addColorStop(0.5, `rgba(28, 22, 14, ${meta.oilOpacity * 0.65})`);
  oilGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = oilGrad;
  ctx.fillRect(0, -barThickness * 0.65, currentLen * 0.38, barThickness * 1.3);

  // Worn heat/friction discoloration near slug neck
  const wearGrad = ctx.createLinearGradient(currentLen * 0.55, 0, currentLen - 12 * p.scale, 0);
  wearGrad.addColorStop(0, 'rgba(0,0,0,0)');
  wearGrad.addColorStop(0.6, `rgba(74, 58, 42, ${meta.wearDarkness})`);
  wearGrad.addColorStop(1, 'rgba(30, 26, 24, 0.35)');
  ctx.fillStyle = wearGrad;
  ctx.fillRect(currentLen * 0.55, -barThickness * 0.48, currentLen * 0.4, barThickness * 0.96);

  // Fine & coarse metallic scratches on the steel shaft
  for (const sc of meta.scratches) {
    const sx = currentLen * sc.yRatio;
    ctx.save();
    ctx.translate(sx, 0);
    ctx.rotate(sc.angle);
    ctx.strokeStyle = `rgba(235, 240, 245, ${sc.alpha * (p.nightMode ? 1.15 : p.lightIntensity)})`;
    ctx.lineWidth = 0.75;
    ctx.beginPath();
    ctx.moveTo(-sc.len * 0.5 * p.scale, -barThickness * 0.35);
    ctx.lineTo(sc.len * 0.5 * p.scale, barThickness * 0.25);
    ctx.stroke();
    ctx.restore();
  }

  // Top-left specular edge highlight
  ctx.strokeStyle = `rgba(245, 248, 252, ${(0.28 + p.swingT * 0.32) * p.lightIntensity})`;
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(2 * p.scale, -barThickness * 0.64);
  ctx.lineTo(currentLen - 15 * p.scale, -barThickness * 0.44);
  ctx.stroke();

  // Embossed steel type slug block at tip
  const slugX = currentLen - 13 * p.scale;
  const slugW = 13 * p.scale;
  const slugH = 8.5 * p.scale;
  const slugGrad = ctx.createLinearGradient(slugX, -slugH / 2, slugX + slugW, slugH / 2);
  slugGrad.addColorStop(0, p.metal.armHighlight);
  slugGrad.addColorStop(0.55, '#52575e');
  slugGrad.addColorStop(1, '#232529');
  ctx.fillStyle = slugGrad;
  ctx.strokeStyle = '#121315';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(slugX, -slugH / 2, slugW, slugH, 1.8 * p.scale);
  ctx.fill();
  ctx.stroke();

  // Ink residue smudge on slug face
  ctx.fillStyle = 'rgba(18, 16, 16, 0.55)';
  ctx.fillRect(slugX + slugW * 0.35, -slugH * 0.32, slugW * 0.5, slugH * 0.64);

  // Pivot rivet pin
  ctx.fillStyle = '#202226';
  ctx.beginPath();
  ctx.arc(0, 0, 2.3 * p.scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = p.metal.armHighlight;
  ctx.beginPath();
  ctx.arc(-0.5 * p.scale, -0.5 * p.scale, 1.1 * p.scale, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}
