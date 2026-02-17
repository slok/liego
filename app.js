// Liego - Lego Picture Generator
// Core application logic.

const BLOCK_SIZE = 16;
const CELL_SIZE = 10;

const imageExtensionsByMimeType = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/bmp": "bmp",
  "image/avif": "avif",
  "image/svg+xml": "svg",
};

const imageMimeTypesByExtension = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  gif: "image/gif",
  bmp: "image/bmp",
  avif: "image/avif",
  svg: "image/svg+xml",
};

// Default selected catalog: "All Tile Colors".
const defaultSelectedCatalogs = ["all_tile_colors", "all_stud_colors"];

const state = {
  image: null,
  imageUrl: null,
  imageWidth: 0,
  imageHeight: 0,
  aspectRatio: 1,
  gridWidth: 48,
  gridHeight: 48,
  colorLimit: 10,
  ditherStrength: 0,
  brightness: 0,
  contrast: 0,
  blurStrength: 0,
  saturationBoost: 0,
  smoothing: false,
  accentSlots: 2,
  selectedCatalogs: [...defaultSelectedCatalogs],
  hiddenColors: [],
  manageMode: "pick",
  manageColorIndex: null,
  managePainting: false,
  manageModalOpen: false,
  manageModalMaximized: false,
  managePendingColor: null,
  manageHistory: {
    undo: [],
    redo: [],
    batch: null,
  },
  paletteSearchMode: "replace",
  projectMeta: null,
  mappedPixels: null,
  mappedPalette: [],
  counts: [],
  activeReplaceIndex: null,
  colorNumbers: new Map(), // Map<normalizedHex, number> for color numbering
};

const elements = {
  imageUpload: document.getElementById("imageUpload"),
  catalogList: document.getElementById("catalogList"),
  availableColorCount: document.getElementById("availableColorCount"),
  colorLimit: document.getElementById("colorLimit"),
  colorLimitValue: document.getElementById("colorLimitValue"),
  ditherStrength: document.getElementById("ditherStrength"),
  ditherStrengthValue: document.getElementById("ditherStrengthValue"),
  brightness: document.getElementById("brightness"),
  brightnessValue: document.getElementById("brightnessValue"),
  contrast: document.getElementById("contrast"),
  contrastValue: document.getElementById("contrastValue"),
  gridWidthPlates: document.getElementById("gridWidthPlates"),
  gridHeightPlates: document.getElementById("gridHeightPlates"),
  gridDotsReadout: document.getElementById("gridDotsReadout"),
  lockAspect: document.getElementById("lockAspect"),
  blurStrength: document.getElementById("blurStrength"),
  blurValue: document.getElementById("blurValue"),
  saturationBoost: document.getElementById("saturationBoost"),
  saturationBoostValue: document.getElementById("saturationBoostValue"),
  smoothing: document.getElementById("smoothing"),
  accentSlots: document.getElementById("accentSlots"),
  totalPlates: document.getElementById("totalPlates"),
  totalDots: document.getElementById("totalDots"),
  gridDimensions: document.getElementById("gridDimensions"),
  estCost: document.getElementById("estCost"),
  previewZoom: document.getElementById("previewZoom"),
  previewZoomValue: document.getElementById("previewZoomValue"),
  managePick: document.getElementById("managePick"),
  managePaint: document.getElementById("managePaint"),
  manageBucket: document.getElementById("manageBucket"),
  manageSelect: document.getElementById("manageSelect"),
  manageUndo: document.getElementById("manageUndo"),
  manageRedo: document.getElementById("manageRedo"),
  managePendingBadge: document.getElementById("managePendingBadge"),
  manageSwatch: document.getElementById("manageSwatch"),
  manageColorName: document.getElementById("manageColorName"),
  manageColorCode: document.getElementById("manageColorCode"),
  printPdf: document.getElementById("printPdf"),
  exportBricklink: document.getElementById("exportBricklink"),
  saveProject: document.getElementById("saveProject"),
  loadProject: document.getElementById("loadProject"),
  projectFile: document.getElementById("projectFile"),
  openManage: document.getElementById("openManage"),
  sourceCanvas: document.getElementById("sourceCanvas"),
  outputCanvas: document.getElementById("outputCanvas"),
  manageCanvas: document.getElementById("manageCanvas"),
  legendList: document.getElementById("legendList"),
  mergeDuplicateColors: document.getElementById("mergeDuplicateColors"),
  status: document.getElementById("status"),
  paletteSearchModal: document.getElementById("paletteSearchModal"),
  paletteSearchInput: document.getElementById("paletteSearchInput"),
  paletteSearchResults: document.getElementById("paletteSearchResults"),
  paletteSearchCount: document.getElementById("paletteSearchCount"),
  paletteSearchClose: document.getElementById("paletteSearchClose"),
  manageModal: document.getElementById("manageModal"),
  manageClose: document.getElementById("manageClose"),
  manageMaximize: document.getElementById("manageMaximize"),
  stickyPreview: document.getElementById("stickyPreview"),
};

const sourceCtx = elements.sourceCanvas.getContext("2d");
const outputCtx = elements.outputCanvas.getContext("2d");

const offscreen = document.createElement("canvas");
const offscreenCtx = offscreen.getContext("2d");

const resized = document.createElement("canvas");
const resizedCtx = resized.getContext("2d");

const clampNumber = (value, min, max) => Math.max(min, Math.min(max, value));

// Snap a value to the nearest multiple of 16, with a minimum of 16.
const snapTo16 = (value) => Math.max(BLOCK_SIZE, Math.round(value / BLOCK_SIZE) * BLOCK_SIZE);

const hexToRgb = (hex) => {
  const normalized = hex.replace("#", "");
  const bigint = parseInt(normalized, 16);
  return {
    r: (bigint >> 16) & 255,
    g: (bigint >> 8) & 255,
    b: bigint & 255,
  };
};

const distanceSq = (a, b) => {
  const dr = a.r - b.r;
  const dg = a.g - b.g;
  const db = a.b - b.b;
  return dr * dr + dg * dg + db * db;
};

const rgbToLab = (rgb) => {
  const sr = rgb.r / 255;
  const sg = rgb.g / 255;
  const sb = rgb.b / 255;

  const linear = (v) => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
  const r = linear(sr);
  const g = linear(sg);
  const b = linear(sb);

  const x = (r * 0.4124 + g * 0.3576 + b * 0.1805) / 0.95047;
  const y = (r * 0.2126 + g * 0.7152 + b * 0.0722) / 1.0;
  const z = (r * 0.0193 + g * 0.1192 + b * 0.9505) / 1.08883;

  const f = (v) => (v > 0.008856 ? Math.cbrt(v) : 7.787 * v + 16 / 116);
  const fx = f(x);
  const fy = f(y);
  const fz = f(z);

  return {
    l: 116 * fy - 16,
    a: 500 * (fx - fy),
    b: 200 * (fy - fz),
  };
};

const labDistanceSq = (a, b) => {
  const dl = a.l - b.l;
  const da = a.a - b.a;
  const db = a.b - b.b;
  return dl * dl + da * da + db * db;
};

// Boost chroma (saturation) of a L*a*b* color.
// factor: 0 = no change, 1 = double chroma.
const boostLabChroma = (lab, factor) => {
  if (factor <= 0) return lab;
  const scale = 1 + factor;
  return { l: lab.l, a: lab.a * scale, b: lab.b * scale };
};

const buildLimitedPalette = (data, paletteColors, limit, accentSlots) => {
  const buckets = new Map();
  for (let i = 0; i < data.length; i += 4) {
    const alpha = data[i + 3];
    if (alpha < 10) continue;
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
    const existing = buckets.get(key) || { count: 0, sumR: 0, sumG: 0, sumB: 0 };
    existing.count += 1;
    existing.sumR += r;
    existing.sumG += g;
    existing.sumB += b;
    buckets.set(key, existing);
  }

  const totalPixels = Math.floor(data.length / 4);
  const minCount = Math.max(20, Math.round(totalPixels * 0.001));
  const bucketList = Array.from(buckets.values())
    .map((bucket) => {
      const avg = {
        r: Math.round(bucket.sumR / bucket.count),
        g: Math.round(bucket.sumG / bucket.count),
        b: Math.round(bucket.sumB / bucket.count),
      };
      const lab = rgbToLab(avg);
      const chroma = Math.sqrt(lab.a * lab.a + lab.b * lab.b);
      return { ...bucket, avg, lab, chroma };
    })
    .sort((a, b) => b.count - a.count);

  const selected = [];
  const selectedIndices = new Set();

  const addClosestPalette = (lab) => {
    let bestIndex = 0;
    let bestDistance = Infinity;
    for (let j = 0; j < paletteColors.length; j += 1) {
      const dist = labDistanceSq(lab, paletteColors[j].lab);
      if (dist < bestDistance) {
        bestDistance = dist;
        bestIndex = j;
      }
    }
    if (!selectedIndices.has(bestIndex)) {
      selectedIndices.add(bestIndex);
      selected.push(paletteColors[bestIndex]);
    }
  };

  const slots = Math.min(accentSlots, limit);
  const accentChroma = 20;
  const accentBuckets = bucketList
    .filter((bucket) => bucket.count >= minCount && bucket.chroma >= accentChroma)
    .sort((a, b) => b.chroma - a.chroma);

  for (const bucket of accentBuckets) {
    addClosestPalette(bucket.lab);
    if (selected.length >= slots) break;
  }

  for (const bucket of bucketList) {
    if (selected.length >= limit) break;
    addClosestPalette(bucket.lab);
  }

  if (selected.length < limit) {
    for (let j = 0; j < paletteColors.length; j += 1) {
      if (!selectedIndices.has(j)) {
        selectedIndices.add(j);
        selected.push(paletteColors[j]);
      }
      if (selected.length >= limit) break;
    }
  }

  return selected.slice(0, limit);
};

const setStatus = (message) => {
  elements.status.textContent = message;
};

function updateLoadProjectIcon() {
  if (!elements.loadProject) return;
  if (!window.lucide?.createIcons) return;
  const locked = elements.loadProject.dataset.locked === "true";
  const iconName = locked ? "external-link" : "folder-open";
  elements.loadProject.innerHTML = `
    <i data-lucide="${iconName}"></i>
    Load project
  `;
  window.lucide.createIcons();
}

const setImageLocked = (locked) => {
  if (elements.imageUpload) {
    elements.imageUpload.disabled = locked;
  }
  const label = document.getElementById("imageUploadLabel");
  if (label) {
    label.classList.toggle("is-disabled", locked);
  }
  if (elements.loadProject) {
    elements.loadProject.dataset.locked = locked ? "true" : "false";
    elements.loadProject.dataset.external = locked ? "true" : "false";
  }
  updateLoadProjectIcon();
};

const getProjectMeta = () => {
  const now = new Date().toISOString();
  if (!state.projectMeta) {
    const id =
      (window.crypto?.randomUUID && window.crypto.randomUUID()) ||
      `liego-${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`;
    state.projectMeta = {
      id,
      createdAt: now,
      updatedAt: now,
    };
    return state.projectMeta;
  }
  state.projectMeta.updatedAt = now;
  return state.projectMeta;
};

let toastTimer = null;
const showToast = (message) => {
  const toast = document.getElementById("toast");
  if (!toast) return;
  toast.textContent = message;
  toast.classList.add("show");
  if (toastTimer) window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    toast.classList.remove("show");
  }, 2200);
};

// --- Palette helpers ---

const getActivePalette = () => {
  if (!window.legoColors) return { id: "lego", name: "Lego", brand: "Lego", colors: [] };
  const colors = window.legoColors.buildMergedPalette(state.selectedCatalogs);
  return {
    id: "lego",
    name: "Lego",
    brand: "Lego",
    colors,
  };
};

const buildPaletteColorData = (palette) =>
  palette.colors.map((color) => {
    const rgb = hexToRgb(color.hex);
    return {
      ...color,
      rgb,
      lab: rgbToLab(rgb),
    };
  });

const findClosestPaletteColor = (paletteColors, targetLab) => {
  if (!paletteColors.length) return null;
  let best = paletteColors[0];
  let bestDistance = Infinity;
  paletteColors.forEach((color) => {
    const dist = labDistanceSq(targetLab, color.lab);
    if (dist < bestDistance) {
      bestDistance = dist;
      best = color;
    }
  });
  return best;
};

// --- Legend ---

const normalizeHex = (hex) => hex.toLowerCase();

const countDuplicateColors = () => {
  if (!state.mappedPalette.length) return 0;
  const seen = new Set();
  let duplicates = 0;
  state.mappedPalette.forEach((color) => {
    if (!color) return;
    const hex = normalizeHex(color.hex);
    if (seen.has(hex)) {
      duplicates += 1;
    } else {
      seen.add(hex);
    }
  });
  return duplicates;
};

const updateMergeDuplicateButton = () => {
  if (!elements.mergeDuplicateColors) return;
  const duplicates = countDuplicateColors();
  elements.mergeDuplicateColors.disabled = duplicates === 0;
  elements.mergeDuplicateColors.title = duplicates
    ? `Merge ${duplicates} duplicate ${duplicates === 1 ? "color" : "colors"}`
    : "No duplicate colors to merge";
};

const getHiddenSet = () => new Set(state.hiddenColors.map(normalizeHex));

const isHiddenColor = (color) => getHiddenSet().has(normalizeHex(color.hex));

// Build a Map from normalized hex -> sequential number (1, 2, 3...).
// Colors are numbered by usage count descending (most used = #1).
const buildColorNumbers = () => {
  const map = new Map();
  if (!state.counts.length || !state.mappedPalette.length) {
    state.colorNumbers = map;
    return;
  }

  // Gather unique colors with counts, deduplicating by hex.
  const colorMap = new Map();
  state.mappedPalette.forEach((color, index) => {
    if (!color || state.counts[index] <= 0) return;
    const hex = normalizeHex(color.hex);
    if (colorMap.has(hex)) {
      colorMap.get(hex).count += state.counts[index];
    } else {
      colorMap.set(hex, { hex, count: state.counts[index] });
    }
  });

  // Sort by count descending, then by hex for stability.
  const sorted = Array.from(colorMap.values()).sort(
    (a, b) => b.count - a.count || a.hex.localeCompare(b.hex)
  );

  sorted.forEach((entry, i) => {
    map.set(entry.hex, i + 1);
  });

  state.colorNumbers = map;
};

// Get the color number for a given hex. Returns "" if not found.
const getColorNumber = (hex) => {
  const num = state.colorNumbers.get(normalizeHex(hex));
  return num != null ? num : "";
};

// Get text color (black or white) based on background luminance.
const getContrastTextColor = (hex) => {
  const h = hex.replace("#", "");
  const bigint = parseInt(h, 16);
  const r = ((bigint >> 16) & 255) / 255;
  const g = ((bigint >> 8) & 255) / 255;
  const b = (bigint & 255) / 255;
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return luminance > 0.45 ? "#000000" : "#ffffff";
};

const toggleHiddenColor = (color) => {
  const hex = normalizeHex(color.hex);
  const hiddenSet = getHiddenSet();
  if (hiddenSet.has(hex)) {
    hiddenSet.delete(hex);
  } else {
    hiddenSet.add(hex);
  }
  state.hiddenColors = Array.from(hiddenSet);
};

const updateLegend = () => {
  elements.legendList.innerHTML = "";
  if (!state.counts.length) {
    const empty = document.createElement("p");
    empty.className = "hint";
    empty.textContent = "Legend will populate after conversion.";
    elements.legendList.appendChild(empty);
    updateMergeDuplicateButton();
    return;
  }

  // Build entries and sort by color number (most used = #1 first).
  const legendEntries = [];
  state.counts.forEach((count, index) => {
    const color = state.mappedPalette[index];
    if (!color || count <= 0) return;
    legendEntries.push({ color, count, index });
  });
  legendEntries.sort((a, b) => {
    const na = getColorNumber(a.color.hex);
    const nb = getColorNumber(b.color.hex);
    if (na === "" && nb === "") return 0;
    if (na === "") return 1;
    if (nb === "") return -1;
    return na - nb;
  });

  legendEntries.forEach(({ color, count, index }) => {
    const hidden = isHiddenColor(color);

    const item = document.createElement("div");
    item.className = "legend-item";
    if (hidden) item.classList.add("is-hidden");

    const swatch = document.createElement("div");
    swatch.className = "swatch legend-swatch";
    swatch.style.background = color.hex;

    const colorNum = getColorNumber(color.hex);

    const info = document.createElement("div");
    const title = document.createElement("strong");
    title.textContent = colorNum !== "" ? `#${colorNum} ${color.name}` : color.name;
    const meta = document.createElement("div");
    meta.className = "legend-meta";
    const tileCount = document.createElement("span");
    tileCount.className = "legend-count";
    tileCount.textContent = `(${count} tiles)`;
    meta.appendChild(tileCount);
    if (color.code) {
      const kbd = document.createElement("kbd");
      kbd.className = "kbd";
      kbd.textContent = `@${color.code}`;
      meta.appendChild(kbd);
    }

    // Color number badge overlaid on the swatch.
    if (colorNum !== "") {
      swatch.style.position = "relative";
      const numBadge = document.createElement("span");
      numBadge.className = "legend-number";
      numBadge.textContent = String(colorNum);
      numBadge.style.color = getContrastTextColor(color.hex);
      swatch.appendChild(numBadge);
    }

    const iconStack = document.createElement("div");
    iconStack.className = "legend-icon";
    iconStack.appendChild(swatch);
    const actions = document.createElement("div");
    actions.className = "legend-actions";
    const visibility = document.createElement("label");
    visibility.className = "switch legend-switch";
    visibility.dataset.index = String(index);
    const visibilityInput = document.createElement("input");
    visibilityInput.className = "switch-input switch-input-sm";
    visibilityInput.type = "checkbox";
    visibilityInput.role = "switch";
    visibilityInput.checked = hidden;
    const visibilityText = document.createElement("span");
    visibilityText.textContent = "Hide";
    visibility.appendChild(visibilityInput);
    visibility.appendChild(visibilityText);
    actions.appendChild(visibility);
    const action = document.createElement("button");
    action.className = "legend-action icon-button";
    action.type = "button";
    action.dataset.index = String(index);
    action.setAttribute("aria-label", "Replace the color");
    action.setAttribute("title", "Replace the color");
    action.innerHTML = '<i data-lucide="pencil"></i>';
    actions.appendChild(action);
    info.appendChild(title);
    info.appendChild(meta);
    info.appendChild(actions);
    item.appendChild(iconStack);
    item.appendChild(info);
    elements.legendList.appendChild(item);
  });
  if (window.lucide?.createIcons) {
    window.lucide.createIcons();
  }
  updateMergeDuplicateButton();
};

// --- Palette search ---

const normalizeQuery = (query) => query.trim().toLowerCase();

const buildSearchResults = (query) => {
  const palette = getActivePalette();
  if (!palette) return [];
  const cleaned = normalizeQuery(query);
  if (!cleaned) return palette.colors;

  if (cleaned.startsWith("#")) {
    const hexQuery = cleaned;
    return palette.colors.filter((color) => color.hex.toLowerCase().startsWith(hexQuery));
  }
  if (cleaned.startsWith("@")) {
    const codeQuery = cleaned.slice(1);
    return palette.colors.filter((color) => color.code && color.code.toLowerCase().includes(codeQuery));
  }
  return palette.colors.filter((color) => color.name.toLowerCase().includes(cleaned));
};

const openPaletteSearch = (index, mode = "replace") => {
  if (!state.mappedPalette.length && mode !== "select") return;
  state.activeReplaceIndex = mode === "replace" ? index : null;
  state.paletteSearchMode = mode;
  elements.paletteSearchInput.value = "";
  renderPaletteSearch("");
  elements.paletteSearchModal.classList.toggle("modal-top", mode === "select");
  elements.paletteSearchModal.classList.add("open");
  elements.paletteSearchModal.setAttribute("aria-hidden", "false");
  elements.paletteSearchInput.focus();
};

const closePaletteSearch = () => {
  elements.paletteSearchModal.classList.remove("open");
  elements.paletteSearchModal.classList.remove("modal-top");
  elements.paletteSearchModal.setAttribute("aria-hidden", "true");
  state.activeReplaceIndex = null;
  state.paletteSearchMode = "replace";
};

const renderPaletteSearch = (query) => {
  const results = buildSearchResults(query);
  elements.paletteSearchResults.innerHTML = "";
  const countLabel = results.length === 1 ? "1 match" : `${results.length} matches`;
  elements.paletteSearchCount.textContent = countLabel;

  const maxResults = 120;
  results.slice(0, maxResults).forEach((color) => {
    const item = document.createElement("button");
    item.type = "button";
    item.className = "search-result";
    item.dataset.code = color.code || "";
    item.dataset.name = color.name || "";
    item.dataset.hex = color.hex;

    const swatch = document.createElement("div");
    swatch.className = "swatch";
    swatch.style.background = color.hex;

    const info = document.createElement("div");
    const title = document.createElement("strong");
    title.textContent = color.name;
    const meta = document.createElement("div");
    meta.className = "result-meta";
    const code = color.code ? `BrickLink #${color.code}` : "";
    meta.textContent = `${color.hex.toUpperCase()}${code ? ` · ${code}` : ""}`;
    info.appendChild(title);
    info.appendChild(meta);

    const action = document.createElement("span");
    action.className = "muted";
    action.textContent = "Select";

    item.appendChild(swatch);
    item.appendChild(info);
    item.appendChild(action);
    elements.paletteSearchResults.appendChild(item);
  });
};

const applyPaletteReplacement = (color) => {
  if (state.activeReplaceIndex === null) return;
  const paletteColor = {
    ...color,
    rgb: hexToRgb(color.hex),
  };
  paletteColor.lab = rgbToLab(paletteColor.rgb);

  state.mappedPalette[state.activeReplaceIndex] = paletteColor;
  renderOutput();
  updateLegend();
  closePaletteSearch();
};

const selectManageColor = (color) => {
  if (!state.mappedPalette.length) return;
  const paletteColor = {
    ...color,
    rgb: hexToRgb(color.hex),
  };
  paletteColor.lab = rgbToLab(paletteColor.rgb);

  const existingIndex = state.mappedPalette.findIndex((entry) => entry && entry.hex === color.hex);
  if (existingIndex >= 0) {
    state.manageColorIndex = existingIndex;
    state.managePendingColor = null;
    state.manageMode = "paint";
    updateManageToolbar();
    closePaletteSearch();
    return;
  }

  state.managePendingColor = paletteColor;
  state.manageColorIndex = null;
  state.manageMode = "paint";
  updateManageToolbar();
  closePaletteSearch();
};

// --- Build stats ---

const PRICE_PER_PIECE = 0.05;
const PRICE_PER_BASEPLATE = 3.50;
const PRICE_PER_CONNECTOR = 0.06;

const updateBuildStats = () => {
  const totalDots = state.gridWidth * state.gridHeight;
  const platesWide = state.gridWidth / BLOCK_SIZE;
  const platesHigh = state.gridHeight / BLOCK_SIZE;
  const totalPlates = platesWide * platesHigh;
  const joins = (platesWide - 1) * platesHigh + platesWide * (platesHigh - 1);
  const totalConnectors = joins * 3;

  elements.totalPlates.textContent = totalPlates;
  elements.totalDots.textContent = totalDots.toLocaleString();
  elements.gridDimensions.textContent = `${state.gridWidth} x ${state.gridHeight}`;

  const cost = totalDots * PRICE_PER_PIECE
    + totalPlates * PRICE_PER_BASEPLATE
    + totalConnectors * PRICE_PER_CONNECTOR;
  elements.estCost.textContent = `~${cost.toFixed(2)} €`;
};

// --- Drawing ---

const drawSourcePreview = () => {
  const width = elements.sourceCanvas.width;
  const height = elements.sourceCanvas.height;
  sourceCtx.clearRect(0, 0, width, height);
  if (!state.image) return;

  const ratio = Math.min(width / state.imageWidth, height / state.imageHeight);
  const drawWidth = state.imageWidth * ratio;
  const drawHeight = state.imageHeight * ratio;
  const x = (width - drawWidth) / 2;
  const y = (height - drawHeight) / 2;

  sourceCtx.drawImage(state.image, x, y, drawWidth, drawHeight);
};

const resizeForGrid = () => {
  if (!state.image) return;

  offscreen.width = state.imageWidth;
  offscreen.height = state.imageHeight;
  offscreenCtx.clearRect(0, 0, offscreen.width, offscreen.height);
  offscreenCtx.drawImage(state.image, 0, 0);

  resized.width = state.gridWidth;
  resized.height = state.gridHeight;
  resizedCtx.clearRect(0, 0, resized.width, resized.height);
  resizedCtx.imageSmoothingEnabled = state.smoothing;
  resizedCtx.imageSmoothingQuality = state.smoothing ? "high" : "low";
  const filters = [];
  if (state.blurStrength > 0) {
    filters.push(`blur(${state.blurStrength}px)`);
  }
  if (state.brightness !== 0) {
    filters.push(`brightness(${100 + state.brightness}%)`);
  }
  if (state.contrast !== 0) {
    filters.push(`contrast(${100 + state.contrast}%)`);
  }
  resizedCtx.filter = filters.length ? filters.join(" ") : "none";
  resizedCtx.drawImage(offscreen, 0, 0, resized.width, resized.height);
  resizedCtx.filter = "none";
};

const mapToPalette = () => {
  const palette = getActivePalette();
  if (!palette || !palette.colors.length) return;

  const paletteColors = palette.colors.map((color) => {
    const rgb = hexToRgb(color.hex);
    return {
      ...color,
      rgb,
      lab: rgbToLab(rgb),
    };
  });

  const imageData = resizedCtx.getImageData(0, 0, resized.width, resized.height);
  const data = imageData.data;
  const limit = clampNumber(state.colorLimit, 2, paletteColors.length);
  const limitedBase = buildLimitedPalette(
    data,
    paletteColors,
    limit,
    state.accentSlots
  );
  const limitedPalette = limitedBase.map((color) => ({ ...color }));
  const limitedCounts = new Array(limitedPalette.length).fill(0);

  const totalPixels = resized.width * resized.height;
  const limitedMapped = new Uint16Array(totalPixels);
  const ditherStrength = clampNumber(state.ditherStrength, 0, 100) / 100;
  const satBoost = clampNumber(state.saturationBoost, 0, 100) / 100;

  if (ditherStrength > 0) {
    const width = resized.width;
    const height = resized.height;
    const errR = new Float32Array(totalPixels);
    const errG = new Float32Array(totalPixels);
    const errB = new Float32Array(totalPixels);

    for (let i = 0; i < totalPixels; i += 1) {
      const idx = i * 4;
      errR[i] = data[idx];
      errG[i] = data[idx + 1];
      errB[i] = data[idx + 2];
    }

    const distributeError = (x, y, er, eg, eb, weight) => {
      if (x < 0 || x >= width || y < 0 || y >= height) return;
      const index = y * width + x;
      errR[index] += er * weight;
      errG[index] += eg * weight;
      errB[index] += eb * weight;
    };

    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const index = y * width + x;
        const idx = index * 4;
        const alpha = data[idx + 3];
        if (alpha < 10) {
          limitedMapped[index] = 0;
          continue;
        }

        const rgb = {
          r: clampNumber(Math.round(errR[index]), 0, 255),
          g: clampNumber(Math.round(errG[index]), 0, 255),
          b: clampNumber(Math.round(errB[index]), 0, 255),
        };
        const lab = boostLabChroma(rgbToLab(rgb), satBoost);
        let bestIndex = 0;
        let bestDistance = Infinity;
        for (let j = 0; j < limitedPalette.length; j += 1) {
          const dist = labDistanceSq(lab, limitedPalette[j].lab);
          if (dist < bestDistance) {
            bestDistance = dist;
            bestIndex = j;
          }
        }

        limitedMapped[index] = bestIndex;
        limitedCounts[bestIndex] += 1;

        const target = limitedPalette[bestIndex].rgb;
        const er = (rgb.r - target.r) * ditherStrength;
        const eg = (rgb.g - target.g) * ditherStrength;
        const eb = (rgb.b - target.b) * ditherStrength;

        distributeError(x + 1, y, er, eg, eb, 7 / 16);
        distributeError(x - 1, y + 1, er, eg, eb, 3 / 16);
        distributeError(x, y + 1, er, eg, eb, 5 / 16);
        distributeError(x + 1, y + 1, er, eg, eb, 1 / 16);
      }
    }
  } else {
    for (let i = 0; i < totalPixels; i += 1) {
      const idx = i * 4;
      const alpha = data[idx + 3];
      const rgb = { r: data[idx], g: data[idx + 1], b: data[idx + 2] };
      const lab = boostLabChroma(rgbToLab(rgb), satBoost);
      let bestIndex = 0;
      let bestDistance = Infinity;
      for (let j = 0; j < limitedPalette.length; j += 1) {
        const dist = labDistanceSq(lab, limitedPalette[j].lab);
        if (dist < bestDistance) {
          bestDistance = dist;
          bestIndex = j;
        }
      }
      if (alpha >= 10) {
        limitedCounts[bestIndex] += 1;
      }
      limitedMapped[i] = bestIndex;
    }
  }

  state.mappedPixels = limitedMapped;
  state.mappedPalette = limitedPalette;
  state.counts = limitedCounts;
};

// Render colored circles on canvas with 16x16 block grid lines.
const renderOutputToCanvas = (canvas, scale, { showNumbers: enableNumbers = true } = {}) => {
  if (!state.mappedPixels) return;

  const scaledCell = CELL_SIZE * scale;
  const width = state.gridWidth * scaledCell;
  const height = state.gridHeight * scaledCell;
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, width, height);

  // Draw background.
  ctx.fillStyle = "#e8e8e8";
  ctx.fillRect(0, 0, width, height);

  // Draw colored circles with color numbers.
  const dotRadius = scaledCell * 0.42;
  const showNumbers = enableNumbers && scaledCell >= 8;
  const fontSize = Math.max(4, Math.round(scaledCell * 0.38));

  for (let y = 0; y < state.gridHeight; y += 1) {
    for (let x = 0; x < state.gridWidth; x += 1) {
      const index = y * state.gridWidth + x;
      const paletteIndex = state.mappedPixels[index];
      const color = state.mappedPalette[paletteIndex];
      if (!isHiddenColor(color)) {
        const cx = x * scaledCell + scaledCell / 2;
        const cy = y * scaledCell + scaledCell / 2;
        ctx.fillStyle = color.hex;
        ctx.beginPath();
        ctx.arc(cx, cy, dotRadius, 0, Math.PI * 2);
        ctx.fill();

        // Draw color number centered in the dot.
        if (showNumbers) {
          const num = getColorNumber(color.hex);
          if (num !== "") {
            ctx.fillStyle = getContrastTextColor(color.hex);
            ctx.font = `bold ${fontSize}px sans-serif`;
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText(String(num), cx, cy);
          }
        }
      }
    }
  }

  // Draw thin grid lines.
  ctx.strokeStyle = "rgba(0, 0, 0, 0.12)";
  ctx.lineWidth = Math.max(0.5, Math.round(scale * 0.3));
  for (let x = 0; x <= state.gridWidth; x += 1) {
    const xPos = x * scaledCell;
    ctx.beginPath();
    ctx.moveTo(xPos, 0);
    ctx.lineTo(xPos, height);
    ctx.stroke();
  }
  for (let y = 0; y <= state.gridHeight; y += 1) {
    const yPos = y * scaledCell;
    ctx.beginPath();
    ctx.moveTo(0, yPos);
    ctx.lineTo(width, yPos);
    ctx.stroke();
  }

  // Draw thick grid lines every 16 cells (block boundaries).
  ctx.strokeStyle = "rgba(0, 0, 0, 0.5)";
  ctx.lineWidth = Math.max(1.5, Math.round(scale * 1.2));
  for (let x = 0; x <= state.gridWidth; x += BLOCK_SIZE) {
    const xPos = x * scaledCell;
    ctx.beginPath();
    ctx.moveTo(xPos, 0);
    ctx.lineTo(xPos, height);
    ctx.stroke();
  }
  for (let y = 0; y <= state.gridHeight; y += BLOCK_SIZE) {
    const yPos = y * scaledCell;
    ctx.beginPath();
    ctx.moveTo(0, yPos);
    ctx.lineTo(width, yPos);
    ctx.stroke();
  }
};

const renderOutput = () => {
  buildColorNumbers();
  renderOutputToCanvas(elements.outputCanvas, 1, { showNumbers: false });
  renderManagePreview();
};

const getManageZoom = () =>
  clampNumber(Number(elements.previewZoom.value) || 1, 0.5, 4);

const updatePreviewZoom = () => {
  const zoom = getManageZoom();
  elements.previewZoomValue.textContent = `${zoom.toFixed(1)}x`;
  if (!elements.manageCanvas) return;
  renderManagePreview();
};

const renderManagePreview = () => {
  if (!elements.manageCanvas) return;
  const zoom = getManageZoom();
  const dpr = window.devicePixelRatio || 1;
  const renderScale = zoom * dpr;
  renderOutputToCanvas(elements.manageCanvas, renderScale, { showNumbers: false });
  // Set CSS display size (logical pixels).
  const cssWidth = state.gridWidth * CELL_SIZE * zoom;
  const cssHeight = state.gridHeight * CELL_SIZE * zoom;
  elements.manageCanvas.style.width = `${cssWidth}px`;
  elements.manageCanvas.style.height = `${cssHeight}px`;
};

const updateManageToolbar = () => {
  if (!elements.managePick || !elements.managePaint || !elements.manageBucket) return;
  const isPick = state.manageMode === "pick";
  const isPaint = state.manageMode === "paint";
  const isBucket = state.manageMode === "bucket";
  elements.managePick.classList.toggle("active", isPick);
  elements.managePaint.classList.toggle("active", isPaint);
  elements.manageBucket.classList.toggle("active", isBucket);
  if (elements.manageCanvas) {
    elements.manageCanvas.classList.toggle("cursor-pick", isPick);
  }

  if (elements.manageUndo) {
    elements.manageUndo.disabled = state.manageHistory.undo.length === 0;
  }
  if (elements.manageRedo) {
    elements.manageRedo.disabled = state.manageHistory.redo.length === 0;
  }

  const color =
    state.managePendingColor ||
    (state.manageColorIndex !== null ? state.mappedPalette[state.manageColorIndex] : null);
  if (!elements.manageSwatch || !elements.manageColorName || !elements.manageColorCode) return;
  if (!color) {
    elements.manageSwatch.style.background = "#fff";
    elements.manageColorName.textContent = "No color selected";
    elements.manageColorCode.textContent = "";
    return;
  }
  elements.manageSwatch.style.background = color.hex;
  elements.manageColorName.textContent = color.name || "Color";
  elements.manageColorCode.textContent = color.code ? `BrickLink #${color.code}` : "";

  if (elements.managePendingBadge) {
    elements.managePendingBadge.style.display = state.managePendingColor ? "inline-flex" : "none";
  }
};

const updateCountsFromMapped = () => {
  if (!state.mappedPixels || !state.mappedPalette.length) return;
  const counts = new Array(state.mappedPalette.length).fill(0);
  for (let i = 0; i < state.mappedPixels.length; i += 1) {
    const idx = state.mappedPixels[i];
    if (Number.isFinite(idx) && counts[idx] !== undefined) {
      counts[idx] += 1;
    }
  }
  state.counts = counts;
  const usedColors = counts.filter((count) => count > 0).length;
  const clamped = clampNumber(usedColors || 3, 3, 32);
  elements.colorLimit.value = clamped;
  state.colorLimit = clamped;
  elements.colorLimitValue.textContent = clamped;
};

const mergeDuplicateColors = () => {
  if (!state.mappedPalette.length || !state.mappedPixels) {
    showToast("No colors to merge.");
    return;
  }
  const duplicates = countDuplicateColors();
  if (duplicates === 0) {
    showToast("No duplicate colors to merge.");
    return;
  }

  const indexMap = new Map();
  const remap = new Array(state.mappedPalette.length);
  const mergedPalette = [];

  state.mappedPalette.forEach((color, index) => {
    if (!color) return;
    const hex = normalizeHex(color.hex);
    const existing = indexMap.get(hex);
    if (existing !== undefined) {
      remap[index] = existing;
      return;
    }
    const newIndex = mergedPalette.length;
    indexMap.set(hex, newIndex);
    remap[index] = newIndex;
    mergedPalette.push({ ...color });
  });

  for (let i = 0; i < state.mappedPixels.length; i += 1) {
    const prev = state.mappedPixels[i];
    if (!Number.isFinite(prev)) continue;
    const next = remap[prev];
    if (Number.isFinite(next)) {
      state.mappedPixels[i] = next;
    }
  }

  const uniqueHidden = new Set(state.hiddenColors.map(normalizeHex));
  state.hiddenColors = Array.from(uniqueHidden);

  state.mappedPalette = mergedPalette;
  if (state.manageColorIndex !== null) {
    const nextIndex = remap[state.manageColorIndex];
    state.manageColorIndex = Number.isFinite(nextIndex) ? nextIndex : null;
  }

  updateCountsFromMapped();
  updateManageToolbar();
  renderOutput();
  updateLegend();
  showToast(`Merged ${duplicates} duplicate ${duplicates === 1 ? "color" : "colors"}.`);
};

// --- Editor undo/redo ---

const startManageBatch = () => {
  if (state.manageHistory.batch) return;
  state.manageHistory.batch = new Map();
};

const addManageChange = (index, prev, next) => {
  if (prev === next) return;
  startManageBatch();
  if (state.manageHistory.batch.has(index)) {
    const existing = state.manageHistory.batch.get(index);
    state.manageHistory.batch.set(index, { prev: existing.prev, next });
    return;
  }
  state.manageHistory.batch.set(index, { prev, next });
};

const finalizeManageBatch = () => {
  const batch = state.manageHistory.batch;
  if (!batch || batch.size === 0) {
    state.manageHistory.batch = null;
    return;
  }
  const changes = Array.from(batch.entries()).map(([index, change]) => ({
    index,
    prev: change.prev,
    next: change.next,
  }));
  state.manageHistory.undo.push(changes);
  state.manageHistory.redo = [];
  state.manageHistory.batch = null;
  updateManageToolbar();
};

const applyManageBatch = (changes, direction) => {
  if (!changes) return;
  changes.forEach(({ index, prev, next }) => {
    state.mappedPixels[index] = direction === "undo" ? prev : next;
  });
  updateCountsFromMapped();
  renderOutput();
  updateLegend();
};

const undoManageChange = () => {
  const changes = state.manageHistory.undo.pop();
  if (!changes) return;
  state.manageHistory.redo.push(changes);
  applyManageBatch(changes, "undo");
  updateManageToolbar();
};

const redoManageChange = () => {
  const changes = state.manageHistory.redo.pop();
  if (!changes) return;
  state.manageHistory.undo.push(changes);
  applyManageBatch(changes, "redo");
  updateManageToolbar();
};

const getManageCellIndex = (event) => {
  if (!state.mappedPixels || !elements.manageCanvas) return;
  const rect = elements.manageCanvas.getBoundingClientRect();
  // Map CSS pixels to grid cells directly from the display size.
  const col = Math.floor(((event.clientX - rect.left) / rect.width) * state.gridWidth);
  const row = Math.floor(((event.clientY - rect.top) / rect.height) * state.gridHeight);
  if (col < 0 || row < 0 || col >= state.gridWidth || row >= state.gridHeight) return;
  const index = row * state.gridWidth + col;
  return index;
};

const paintManageCell = (index) => {
  if (!Number.isFinite(index)) return;
  if (state.manageColorIndex === null && state.managePendingColor) {
    const pending = state.managePendingColor;
    const existingIndex = state.mappedPalette.findIndex((entry) => entry && entry.hex === pending.hex);
    if (existingIndex >= 0) {
      state.manageColorIndex = existingIndex;
      state.managePendingColor = null;
    } else {
      if (state.mappedPalette.length >= 32) {
        setStatus("Maximum of 32 colors reached.");
        showToast("Maximum of 32 colors reached.");
        return;
      }
      const paletteColor = {
        ...pending,
        rgb: hexToRgb(pending.hex),
      };
      paletteColor.lab = rgbToLab(paletteColor.rgb);
      state.mappedPalette.push(paletteColor);
      state.manageColorIndex = state.mappedPalette.length - 1;
      state.managePendingColor = null;
      elements.colorLimit.value = Math.min(32, state.mappedPalette.length);
      syncStateFromInputs();
      updateLegend();
    }
  }

  if (state.manageColorIndex === null) {
    setStatus("Pick a color first.");
    return;
  }
  const prev = state.mappedPixels[index];
  const next = state.manageColorIndex;
  if (prev === next) return;
  state.mappedPixels[index] = next;
  addManageChange(index, prev, next);
  updateCountsFromMapped();
  renderOutput();
  updateLegend();
};

const applyManageBucket = (startIndex) => {
  if (!Number.isFinite(startIndex)) return;
  if (state.manageColorIndex === null && state.managePendingColor) {
    const pending = state.managePendingColor;
    const existingIndex = state.mappedPalette.findIndex((entry) => entry && entry.hex === pending.hex);
    if (existingIndex >= 0) {
      state.manageColorIndex = existingIndex;
      state.managePendingColor = null;
    } else {
      if (state.mappedPalette.length >= 32) {
        setStatus("Maximum of 32 colors reached.");
        showToast("Maximum of 32 colors reached.");
        return;
      }
      const paletteColor = {
        ...pending,
        rgb: hexToRgb(pending.hex),
      };
      paletteColor.lab = rgbToLab(paletteColor.rgb);
      state.mappedPalette.push(paletteColor);
      state.manageColorIndex = state.mappedPalette.length - 1;
      state.managePendingColor = null;
      elements.colorLimit.value = Math.min(32, state.mappedPalette.length);
      syncStateFromInputs();
      updateLegend();
    }
  }

  if (state.manageColorIndex === null) {
    setStatus("Pick a color first.");
    return;
  }

  const target = state.mappedPixels[startIndex];
  const replacement = state.manageColorIndex;
  if (target === replacement) return;

  startManageBatch();
  const stack = [startIndex];
  const visited = new Set();

  while (stack.length) {
    const index = stack.pop();
    if (visited.has(index)) continue;
    visited.add(index);
    if (state.mappedPixels[index] !== target) continue;
    const prev = state.mappedPixels[index];
    state.mappedPixels[index] = replacement;
    addManageChange(index, prev, replacement);

    const row = Math.floor(index / state.gridWidth);
    const col = index % state.gridWidth;
    if (col > 0) stack.push(index - 1);
    if (col < state.gridWidth - 1) stack.push(index + 1);
    if (row > 0) stack.push(index - state.gridWidth);
    if (row < state.gridHeight - 1) stack.push(index + state.gridWidth);
  }

  finalizeManageBatch();
  updateCountsFromMapped();
  renderOutput();
  updateLegend();
};

const handleManageClick = (event) => {
  const index = getManageCellIndex(event);
  if (!Number.isFinite(index)) return;
  const current = state.mappedPixels[index];

  if (state.manageMode === "pick") {
    state.manageColorIndex = current;
    state.managePendingColor = null;
    state.manageMode = "paint";
    updateManageToolbar();
    return;
  }
  if (state.manageMode === "bucket") {
    applyManageBucket(index);
    return;
  }
  paintManageCell(index);
};

// --- Core pipeline ---

const updateAll = () => {
  if (!state.image) {
    setStatus("Upload an image to begin.");
    return;
  }

  const palette = getActivePalette();
  if (!palette || !palette.colors.length) {
    setStatus("Select at least one catalog to start.");
    return;
  }

  setStatus("Processing...");
  resizeForGrid();
  mapToPalette();
  renderOutput();
  updateLegend();
  updateBuildStats();
  setStatus("Preview updated.");
};

// Convert plates input to dots, maintaining aspect ratio if locked.
const platesToDots = (plates) => Math.max(1, Math.round(plates)) * BLOCK_SIZE;

const updateGridDotsReadout = () => {
  if (elements.gridDotsReadout) {
    elements.gridDotsReadout.textContent = `${state.gridWidth} x ${state.gridHeight} dots`;
  }
};

const updateGridFromWidth = () => {
  if (!state.image || !elements.lockAspect.checked) return;
  const widthPlates = Math.max(1, Math.round(Number(elements.gridWidthPlates.value) || 1));
  const widthDots = widthPlates * BLOCK_SIZE;
  const heightDots = snapTo16(widthDots / state.aspectRatio);
  const heightPlates = heightDots / BLOCK_SIZE;
  elements.gridWidthPlates.value = widthPlates;
  elements.gridHeightPlates.value = heightPlates;
};

const updateGridFromHeight = () => {
  if (!state.image || !elements.lockAspect.checked) return;
  const heightPlates = Math.max(1, Math.round(Number(elements.gridHeightPlates.value) || 1));
  const heightDots = heightPlates * BLOCK_SIZE;
  const widthDots = snapTo16(heightDots * state.aspectRatio);
  const widthPlates = widthDots / BLOCK_SIZE;
  elements.gridWidthPlates.value = widthPlates;
  elements.gridHeightPlates.value = heightPlates;
};

// --- Catalog UI ---

const populateCatalogs = () => {
  if (!window.legoColors || !elements.catalogList) return;
  elements.catalogList.innerHTML = "";

  const groups = [
    { key: "dynamic", label: "BrickLink Catalogs" },
  ];

  groups.forEach((group) => {
    const catalogs = window.legoColors.ALL_CATALOGS.filter((c) => c.group === group.key);
    if (!catalogs.length) return;

    const groupLabel = document.createElement("div");
    groupLabel.className = "catalog-group-label";
    groupLabel.textContent = group.label;
    elements.catalogList.appendChild(groupLabel);

    catalogs.forEach((catalog) => {
      const label = document.createElement("label");
      label.className = "check catalog-check";
      const input = document.createElement("input");
      input.type = "checkbox";
      input.value = catalog.id;
      input.checked = state.selectedCatalogs.includes(catalog.id);
      input.addEventListener("change", onCatalogChange);
      const span = document.createElement("span");
      const colorCount = Object.keys(catalog.studMap).length;
      span.textContent = `${catalog.name} (${colorCount} colors)`;
      label.appendChild(input);
      label.appendChild(span);
      elements.catalogList.appendChild(label);
    });
  });

  updateAvailableColorCount();
};

const onCatalogChange = () => {
  const checkboxes = elements.catalogList.querySelectorAll('input[type="checkbox"]');
  state.selectedCatalogs = [];
  checkboxes.forEach((cb) => {
    if (cb.checked) {
      state.selectedCatalogs.push(cb.value);
    }
  });
  updateAvailableColorCount();
  updateAll();
};

const updateAvailableColorCount = () => {
  if (!window.legoColors) return;
  const palette = window.legoColors.buildMergedPalette(state.selectedCatalogs);
  elements.availableColorCount.textContent = palette.length;
};

// --- State sync ---

const syncStateFromInputs = () => {
  const widthPlates = Math.max(1, Math.round(Number(elements.gridWidthPlates.value) || 1));
  const heightPlates = Math.max(1, Math.round(Number(elements.gridHeightPlates.value) || 1));
  state.gridWidth = widthPlates * BLOCK_SIZE;
  state.gridHeight = heightPlates * BLOCK_SIZE;
  elements.gridWidthPlates.value = widthPlates;
  elements.gridHeightPlates.value = heightPlates;
  updateGridDotsReadout();
  state.colorLimit = clampNumber(Number(elements.colorLimit.value) || 10, 2, 32);
  state.ditherStrength = clampNumber(Number(elements.ditherStrength.value) || 0, 0, 100);
  state.brightness = clampNumber(Number(elements.brightness.value) || 0, -50, 50);
  state.contrast = clampNumber(Number(elements.contrast.value) || 0, -50, 50);
  state.blurStrength = Number(elements.blurStrength.value) || 0;
  state.saturationBoost = clampNumber(Number(elements.saturationBoost.value) || 0, 0, 100);
  state.smoothing = elements.smoothing.checked;
  state.accentSlots = clampNumber(Number(elements.accentSlots.value) || 0, 0, 4);

  elements.colorLimitValue.textContent = state.colorLimit;
  elements.ditherStrengthValue.textContent = state.ditherStrength;
  elements.brightnessValue.textContent = state.brightness;
  elements.contrastValue.textContent = state.contrast;
  elements.blurValue.textContent = state.blurStrength;
  elements.saturationBoostValue.textContent = state.saturationBoost;
  updateBuildStats();
};

// --- Project save/load ---

const buildProjectData = (image) => {
  const meta = getProjectMeta();
  const settings = {
    selectedCatalogs: state.selectedCatalogs,
    gridWidth: state.gridWidth,
    gridHeight: state.gridHeight,
    colorLimit: state.colorLimit,
    ditherStrength: state.ditherStrength,
    brightness: state.brightness,
    contrast: state.contrast,
    blurStrength: state.blurStrength,
    saturationBoost: state.saturationBoost,
    smoothing: state.smoothing,
    accentSlots: state.accentSlots,
    hiddenColors: state.hiddenColors,
    lockAspect: elements.lockAspect.checked,
  };

  return {
    schemaVersion: "V1",
    metadata: meta,
    settings,
    image: image
      ? {
          fileName: image.fileName,
          mimeType: image.mimeType,
        }
      : null,
    mappedPixels: state.mappedPixels ? Array.from(state.mappedPixels) : null,
    mappedPalette: state.mappedPalette ? state.mappedPalette : null,
  };
};

const getImageExtensionFromMimeType = (mimeType) => {
  if (!mimeType) return "png";
  return imageExtensionsByMimeType[mimeType.toLowerCase()] || "png";
};

const getImageMimeTypeFromFileName = (fileName) => {
  if (!fileName) return "";
  const ext = fileName.split(".").pop()?.toLowerCase();
  if (!ext) return "";
  return imageMimeTypesByExtension[ext] || "";
};

const getImageAsset = async () => {
  if (!state.imageUrl) return null;
  const response = await fetch(state.imageUrl);
  const blob = await response.blob();
  const mimeType = blob.type || "image/png";
  const extension = getImageExtensionFromMimeType(mimeType);

  return {
    blob,
    mimeType,
    fileName: `image.${extension}`,
  };
};

const saveProject = async () => {
  if (!state.image) {
    setStatus("Upload an image to save a project.");
    return;
  }
  if (!window.JSZip) {
    setStatus("Project export is unavailable.");
    return;
  }

  syncStateFromInputs();
  const zip = new window.JSZip();
  const imageAsset = await getImageAsset();
  const project = buildProjectData(imageAsset);
  zip.file("project.json", JSON.stringify(project, null, 2));

  if (imageAsset?.blob) {
    zip.file(imageAsset.fileName, imageAsset.blob);
  }

  const blob = await zip.generateAsync({ type: "blob" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${project.metadata?.id || "project"}.liego`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
  showToast("Project saved.");
};

const applyProjectSettings = (settings) => {
  if (!settings) return;
  if (Array.isArray(settings.selectedCatalogs)) {
    state.selectedCatalogs = settings.selectedCatalogs;
    // Update catalog checkboxes.
    const checkboxes = elements.catalogList.querySelectorAll('input[type="checkbox"]');
    checkboxes.forEach((cb) => {
      cb.checked = state.selectedCatalogs.includes(cb.value);
    });
    updateAvailableColorCount();
  }
  if (Number.isFinite(settings.gridWidth)) elements.gridWidthPlates.value = Math.max(1, Math.round(settings.gridWidth / BLOCK_SIZE));
  if (Number.isFinite(settings.gridHeight)) elements.gridHeightPlates.value = Math.max(1, Math.round(settings.gridHeight / BLOCK_SIZE));
  if (Number.isFinite(settings.colorLimit)) elements.colorLimit.value = settings.colorLimit;
  if (Number.isFinite(settings.ditherStrength)) elements.ditherStrength.value = settings.ditherStrength;
  if (Number.isFinite(settings.brightness)) elements.brightness.value = settings.brightness;
  if (Number.isFinite(settings.contrast)) elements.contrast.value = settings.contrast;
  if (Number.isFinite(settings.blurStrength)) elements.blurStrength.value = settings.blurStrength;
  if (Number.isFinite(settings.saturationBoost)) elements.saturationBoost.value = settings.saturationBoost;
  if (typeof settings.smoothing === "boolean") elements.smoothing.checked = settings.smoothing;
  if (Number.isFinite(settings.accentSlots)) elements.accentSlots.value = settings.accentSlots;
  if (Array.isArray(settings.hiddenColors)) {
    state.hiddenColors = settings.hiddenColors;
  }
  if (typeof settings.lockAspect === "boolean") elements.lockAspect.checked = settings.lockAspect;
  syncStateFromInputs();
};

const loadImageFromBlob = (blob) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = event.target.result;
      state.imageUrl = img.src;
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });

const loadProject = async (file) => {
  if (!file || !window.JSZip) return;
  const zip = await window.JSZip.loadAsync(file);
  const projectText = await zip.file("project.json")?.async("string");
  if (!projectText) {
    setStatus("Invalid project file.");
    return;
  }
  const project = JSON.parse(projectText);
  if (project.metadata) {
    state.projectMeta = {
      id: project.metadata.id || state.projectMeta?.id || null,
      createdAt: project.metadata.createdAt || state.projectMeta?.createdAt || null,
      updatedAt: project.metadata.updatedAt || state.projectMeta?.updatedAt || null,
    };
  } else {
    state.projectMeta = null;
  }
  applyProjectSettings(project.settings || {});
  setImageLocked(true);

  const imageCandidates = [];
  if (project.image?.fileName) {
    imageCandidates.push(project.image.fileName);
  }
  imageCandidates.push("image.png");

  const zipImageEntries = Object.keys(zip.files).filter((entry) => /^image\.[^/]+$/i.test(entry));
  zipImageEntries.forEach((entry) => {
    if (!imageCandidates.includes(entry)) {
      imageCandidates.push(entry);
    }
  });

  let imageFile = null;
  let imageMimeType = project.image?.mimeType || "";
  for (const imageCandidate of imageCandidates) {
    const candidate = zip.file(imageCandidate);
    if (!candidate) continue;
    imageFile = candidate;
    if (!imageMimeType) {
      imageMimeType = getImageMimeTypeFromFileName(imageCandidate);
    }
    break;
  }

  if (imageFile) {
    let blob = await imageFile.async("blob");
    if (imageMimeType && blob.type !== imageMimeType) {
      blob = new Blob([blob], { type: imageMimeType });
    }

    try {
      const img = await loadImageFromBlob(blob);
      state.image = img;
      state.imageWidth = img.naturalWidth;
      state.imageHeight = img.naturalHeight;
      state.aspectRatio = state.imageWidth / state.imageHeight;
      drawSourcePreview();
    } catch (error) {
      state.image = null;
      state.imageUrl = null;
      state.imageWidth = 0;
      state.imageHeight = 0;
      state.aspectRatio = 1;
      drawSourcePreview();
      setStatus("Project image could not be loaded. Restoring pattern data.");
    }
  }

  if (project.mappedPixels && project.mappedPalette) {
    state.mappedPixels = project.mappedPixels;
    state.mappedPalette = project.mappedPalette;
    updateCountsFromMapped();
    renderOutput();
    updateLegend();
  } else {
    updateAll();
  }
  showToast("Project loaded.");
};

const handleFile = (file) => {
  if (!file) return;
  if (!file.type.startsWith("image/")) {
    setStatus("Please upload an image file.");
    return;
  }

  const reader = new FileReader();
  reader.onload = (event) => {
    const img = new Image();
    img.onload = () => {
      state.image = img;
      state.imageWidth = img.naturalWidth;
      state.imageHeight = img.naturalHeight;
      state.aspectRatio = state.imageWidth / state.imageHeight;
      setImageLocked(true);

      // Auto-calculate grid size in plates.
      const targetWidthDots = snapTo16(clampNumber(state.imageWidth, 32, 128));
      const targetHeightDots = snapTo16(targetWidthDots / state.aspectRatio);
      elements.gridWidthPlates.value = targetWidthDots / BLOCK_SIZE;
      elements.gridHeightPlates.value = targetHeightDots / BLOCK_SIZE;

      drawSourcePreview();
      syncStateFromInputs();
      updateAll();
    };
    img.src = event.target.result;
    state.imageUrl = img.src;
  };
  reader.readAsDataURL(file);
};

const setPdfLoading = (loading) => {
  if (!elements.printPdf) return;
  elements.printPdf.classList.toggle("loading", loading);
  elements.printPdf.disabled = loading;
};

const printPdf = async () => {
  if (!state.mappedPixels) return;
  if (!window.LiegoPdf?.downloadPatternPdf) {
    setStatus("PDF export is unavailable.");
    return;
  }

  syncStateFromInputs();
  try {
    setPdfLoading(true);
    buildColorNumbers();
    await window.LiegoPdf.downloadPatternPdf({
      gridWidth: state.gridWidth,
      gridHeight: state.gridHeight,
      blockSize: BLOCK_SIZE,
      mappedPixels: state.mappedPixels,
      mappedPalette: state.mappedPalette,
      counts: state.counts,
      hiddenColors: state.hiddenColors,
      colorNumbers: state.colorNumbers,
      hexToPartNo: buildHexToPartNo(),
    });
  } finally {
    setPdfLoading(false);
  }
};

// Build a lookup: hex -> BrickLink part number from the selected catalogs.
// Prefer tile (98138) over plate (4073) when a color exists in both.
const buildHexToPartNo = () => {
  const catalogs = window.legoColors.ALL_CATALOGS;
  const map = new Map();
  ["all_stud_colors", "all_tile_colors"].forEach((catalogId) => {
    if (!state.selectedCatalogs.includes(catalogId)) return;
    const catalog = catalogs.find((c) => c.id === catalogId);
    if (!catalog || !catalog.partNo) return;
    Object.keys(catalog.studMap).forEach((hex) => {
      map.set(hex.toLowerCase(), catalog.partNo);
    });
  });
  return map;
};

const exportBricklinkXml = () => {
  if (!state.mappedPixels || !state.counts.length) return;

  // Aggregate quantities per unique hex (palette can have duplicate entries).
  const hexQty = new Map();
  state.counts.forEach((count, index) => {
    const color = state.mappedPalette[index];
    if (!color || count <= 0) return;
    const hex = color.hex.toLowerCase();
    hexQty.set(hex, (hexQty.get(hex) || 0) + count);
  });

  const hexToPartNo = buildHexToPartNo();

  // Build XML items for tiles/plates.
  const items = [];
  hexQty.forEach((qty, hex) => {
    const colorInfo = window.legoColors.getColorByHex(hex);
    if (!colorInfo) return;
    const partNo = hexToPartNo.get(hex) || "98138";
    items.push(
      `  <ITEM>\n` +
      `    <ITEMTYPE>P</ITEMTYPE>\n` +
      `    <ITEMID>${partNo}</ITEMID>\n` +
      `    <COLOR>${colorInfo.id}</COLOR>\n` +
      `    <MINQTY>${qty}</MINQTY>\n` +
      `  </ITEM>`
    );
  });

  if (!items.length) return;

  // Baseplates (65803) — one per 16x16 block, Black (color 11).
  const platesWide = Math.ceil(state.gridWidth / BLOCK_SIZE);
  const platesHigh = Math.ceil(state.gridHeight / BLOCK_SIZE);
  const baseplateQty = platesWide * platesHigh;
  items.push(
    `  <ITEM>\n` +
    `    <ITEMTYPE>P</ITEMTYPE>\n` +
    `    <ITEMID>65803</ITEMID>\n` +
    `    <COLOR>11</COLOR>\n` +
    `    <MINQTY>${baseplateQty}</MINQTY>\n` +
    `  </ITEM>`
  );

  // Technic pins / connectors (2780) — 3 per join between adjacent baseplates, Black (color 11).
  // Horizontal joins: (platesWide - 1) * platesHigh
  // Vertical joins:   platesWide * (platesHigh - 1)
  const joins = (platesWide - 1) * platesHigh + platesWide * (platesHigh - 1);
  const connectorQty = joins * 3;
  if (connectorQty > 0) {
    items.push(
      `  <ITEM>\n` +
      `    <ITEMTYPE>P</ITEMTYPE>\n` +
      `    <ITEMID>2780</ITEMID>\n` +
      `    <COLOR>11</COLOR>\n` +
      `    <MINQTY>${connectorQty}</MINQTY>\n` +
      `  </ITEM>`
    );
  }

  const xml = `<INVENTORY>\n${items.join("\n")}\n</INVENTORY>`;

  // Copy to clipboard.
  navigator.clipboard.writeText(xml).then(() => {
    showToast("BrickLink XML copied to clipboard.");
  }).catch(() => {
    showToast("Failed to copy to clipboard.");
  });
};

// --- Initialization ---

populateCatalogs();
syncStateFromInputs();
updateLegend();
updateLoadProjectIcon();
updateBuildStats();
if (window.lucide?.createIcons) {
  window.lucide.createIcons();
}

// --- Event listeners ---

elements.imageUpload.addEventListener("change", (event) => {
  const file = event.target.files[0];
  handleFile(file);
});

elements.colorLimit.addEventListener("input", () => {
  syncStateFromInputs();
});

elements.colorLimit.addEventListener("change", () => {
  updateAll();
});

elements.ditherStrength.addEventListener("input", () => {
  syncStateFromInputs();
});

elements.ditherStrength.addEventListener("change", () => {
  updateAll();
});

elements.brightness.addEventListener("input", () => {
  syncStateFromInputs();
});

elements.brightness.addEventListener("change", () => {
  updateAll();
});

elements.contrast.addEventListener("input", () => {
  syncStateFromInputs();
});

elements.contrast.addEventListener("change", () => {
  updateAll();
});

elements.gridWidthPlates.addEventListener("input", () => {
  updateGridFromWidth();
  syncStateFromInputs();
});

elements.gridWidthPlates.addEventListener("change", () => {
  syncStateFromInputs();
  updateAll();
});

elements.gridHeightPlates.addEventListener("input", () => {
  updateGridFromHeight();
  syncStateFromInputs();
});

elements.gridHeightPlates.addEventListener("change", () => {
  syncStateFromInputs();
  updateAll();
});

elements.lockAspect.addEventListener("change", () => {
  if (elements.lockAspect.checked) {
    updateGridFromWidth();
  }
  syncStateFromInputs();
  updateAll();
});

elements.previewZoom.addEventListener("input", () => {
  updatePreviewZoom();
});

elements.previewZoom.addEventListener("change", () => {
  updatePreviewZoom();
});

const openManageModal = () => {
  if (!elements.manageModal) return;
  elements.manageModal.classList.add("open");
  elements.manageModal.classList.toggle("maximized", state.manageModalMaximized);
  elements.manageModal.setAttribute("aria-hidden", "false");
  state.manageModalOpen = true;
  if (window.lucide?.createIcons) {
    elements.manageMaximize.innerHTML = `
      <i data-lucide="${state.manageModalMaximized ? "minimize-2" : "maximize-2"}"></i>
    `;
    window.lucide.createIcons();
  }
  updateManageToolbar();
  renderManagePreview();
};

const closeManageModal = () => {
  if (!elements.manageModal) return;
  elements.manageModal.classList.remove("open");
  elements.manageModal.setAttribute("aria-hidden", "true");
  state.manageModalOpen = false;
  finalizeManageBatch();
};

elements.accentSlots.addEventListener("input", () => {
  syncStateFromInputs();
});

elements.accentSlots.addEventListener("change", () => {
  updateAll();
});

elements.blurStrength.addEventListener("input", () => {
  syncStateFromInputs();
});

elements.blurStrength.addEventListener("change", () => {
  updateAll();
});

elements.saturationBoost.addEventListener("input", () => {
  syncStateFromInputs();
});

elements.saturationBoost.addEventListener("change", () => {
  updateAll();
});

elements.smoothing.addEventListener("change", () => {
  syncStateFromInputs();
  updateAll();
});

elements.smoothing.addEventListener("input", () => {
  syncStateFromInputs();
  updateAll();
});

elements.stickyPreview.addEventListener("change", (e) => {
  document.querySelector(".panel.preview").classList.toggle("sticky", e.target.checked);
});

elements.printPdf.addEventListener("click", () => {
  printPdf();
});

elements.exportBricklink.addEventListener("click", () => {
  exportBricklinkXml();
});

elements.saveProject.addEventListener("click", () => {
  saveProject();
});

elements.loadProject.addEventListener("click", () => {
  const locked = elements.loadProject.dataset.locked === "true";
  if (locked) {
    window.open(window.location.href, "_blank", "noopener");
    return;
  }
  elements.projectFile.click();
});

elements.projectFile.addEventListener("change", (event) => {
  const file = event.target.files[0];
  loadProject(file);
  event.target.value = "";
});

elements.openManage.addEventListener("click", () => {
  openManageModal();
});

elements.manageClose.addEventListener("click", () => {
  closeManageModal();
});

elements.manageModal.addEventListener("click", (event) => {
  if (event.target === elements.manageModal) {
    closeManageModal();
  }
});

elements.manageMaximize.addEventListener("click", () => {
  state.manageModalMaximized = !state.manageModalMaximized;
  elements.manageModal.classList.toggle("maximized", state.manageModalMaximized);
  if (window.lucide?.createIcons) {
    elements.manageMaximize.innerHTML = `
      <i data-lucide="${state.manageModalMaximized ? "minimize-2" : "maximize-2"}"></i>
    `;
    window.lucide.createIcons();
  }
});

elements.managePick.addEventListener("click", () => {
  state.manageMode = "pick";
  updateManageToolbar();
});

elements.manageSelect.addEventListener("click", () => {
  openPaletteSearch(null, "select");
});

elements.managePaint.addEventListener("click", () => {
  state.manageMode = "paint";
  updateManageToolbar();
});

elements.manageBucket.addEventListener("click", () => {
  state.manageMode = "bucket";
  updateManageToolbar();
});

elements.manageUndo.addEventListener("click", () => {
  undoManageChange();
});

elements.manageRedo.addEventListener("click", () => {
  redoManageChange();
});

elements.manageCanvas.addEventListener("mousedown", (event) => {
  if (event.button === 2) {
    event.preventDefault();
    const index = getManageCellIndex(event);
    if (!Number.isFinite(index)) return;
    state.manageColorIndex = state.mappedPixels[index];
    state.managePendingColor = null;
    state.manageMode = "paint";
    updateManageToolbar();
    return;
  }
  if (state.manageMode === "pick") {
    handleManageClick(event);
    return;
  }
  if (state.manageMode === "bucket") {
    handleManageClick(event);
    return;
  }
  state.managePainting = true;
  startManageBatch();
  const index = getManageCellIndex(event);
  paintManageCell(index);
});

elements.manageCanvas.addEventListener("mousemove", (event) => {
  if (!state.managePainting || state.manageMode !== "paint") return;
  const index = getManageCellIndex(event);
  paintManageCell(index);
});

elements.manageCanvas.addEventListener("contextmenu", (event) => {
  event.preventDefault();
});

elements.manageCanvas.addEventListener("mouseup", () => {
  state.managePainting = false;
  finalizeManageBatch();
});

elements.manageCanvas.addEventListener("mouseleave", () => {
  state.managePainting = false;
  finalizeManageBatch();
});

window.addEventListener("mouseup", () => {
  state.managePainting = false;
  finalizeManageBatch();
});

window.addEventListener("keydown", (event) => {
  const isMod = event.ctrlKey || event.metaKey;
  if (!isMod || !state.manageModalOpen) return;
  if (event.key.toLowerCase() !== "z") return;
  event.preventDefault();
  if (event.shiftKey) {
    redoManageChange();
  } else {
    undoManageChange();
  }
});

window.addEventListener("beforeunload", (event) => {
  event.preventDefault();
  event.returnValue = "Are you sure you want to close Liego?";
});

elements.legendList.addEventListener("click", (event) => {
  const visibility = event.target.closest(".legend-switch");
  if (visibility) {
    const index = Number(visibility.dataset.index);
    if (!Number.isFinite(index)) return;
    const color = state.mappedPalette[index];
    if (!color) return;
    toggleHiddenColor(color);
    renderOutput();
    updateLegend();
    return;
  }
  const button = event.target.closest(".legend-action");
  if (!button) return;
  const index = Number(button.dataset.index);
  if (!Number.isFinite(index)) return;
  openPaletteSearch(index);
});

if (elements.mergeDuplicateColors) {
  elements.mergeDuplicateColors.addEventListener("click", () => {
    mergeDuplicateColors();
  });
}

elements.paletteSearchInput.addEventListener("input", (event) => {
  renderPaletteSearch(event.target.value);
});

elements.paletteSearchInput.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    closePaletteSearch();
  }
});

elements.paletteSearchResults.addEventListener("click", (event) => {
  const item = event.target.closest(".search-result");
  if (!item) return;
  const palette = getActivePalette();
  if (!palette) return;
  const hex = item.dataset.hex;
  const match = palette.colors.find((color) => color.hex === hex);
  if (!match) return;
  if (state.paletteSearchMode === "select") {
    selectManageColor(match);
  } else {
    applyPaletteReplacement(match);
  }
});

elements.paletteSearchClose.addEventListener("click", () => {
  closePaletteSearch();
});

elements.paletteSearchModal.addEventListener("click", (event) => {
  if (event.target === elements.paletteSearchModal) {
    closePaletteSearch();
  }
});
