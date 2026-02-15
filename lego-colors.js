// Liego - Lego 1x1 Tile Color Catalog
// Based on BrickLink color data. All 88 solid BrickLink colors plus
// set-based catalogs with piece counts.
// Source: https://github.com/debkbanerji/lego-art-remix

const ALL_BRICKLINK_SOLID_COLORS = [
  { name: "White", hex: "#ffffff", id: 1 },
  { name: "Very Light Gray", hex: "#e8e8e8", id: 49 },
  { name: "Very Light Bluish Gray", hex: "#e4e8e8", id: 99 },
  { name: "Light Bluish Gray", hex: "#afb5c7", id: 86 },
  { name: "Light Gray", hex: "#9c9c9c", id: 9 },
  { name: "Dark Gray", hex: "#6b5a5a", id: 10 },
  { name: "Dark Bluish Gray", hex: "#595d60", id: 85 },
  { name: "Black", hex: "#212121", id: 11 },
  { name: "Dark Red", hex: "#6a0e15", id: 59 },
  { name: "Red", hex: "#b30006", id: 5 },
  { name: "Rust", hex: "#b52c20", id: 27 },
  { name: "Coral", hex: "#f88379", id: 220 },
  { name: "Salmon", hex: "#f45c40", id: 25 },
  { name: "Light Salmon", hex: "#ffdedc", id: 26 },
  { name: "Sand Red", hex: "#8c6b6b", id: 58 },
  { name: "Reddish Brown", hex: "#89351d", id: 88 },
  { name: "Brown", hex: "#532115", id: 8 },
  { name: "Dark Brown", hex: "#330000", id: 120 },
  { name: "Dark Tan", hex: "#907450", id: 69 },
  { name: "Tan", hex: "#dec69c", id: 2 },
  { name: "Light Nougat", hex: "#feccb0", id: 90 },
  { name: "Nougat", hex: "#ffaf7d", id: 28 },
  { name: "Medium Nougat", hex: "#e3a05b", id: 150 },
  { name: "Dark Nougat", hex: "#e78b3e", id: 225 },
  { name: "Medium Brown", hex: "#a16c42", id: 91 },
  { name: "Fabuland Brown", hex: "#b3694e", id: 106 },
  { name: "Fabuland Orange", hex: "#ef9121", id: 160 },
  { name: "Earth Orange", hex: "#e6881d", id: 29 },
  { name: "Dark Orange", hex: "#b35408", id: 68 },
  { name: "Neon Orange", hex: "#fa5947", id: 165 },
  { name: "Orange", hex: "#ff7e14", id: 4 },
  { name: "Medium Orange", hex: "#ffa531", id: 31 },
  { name: "Bright Light Orange", hex: "#f7ba30", id: 110 },
  { name: "Light Orange", hex: "#f7ad63", id: 32 },
  { name: "Very Light Orange", hex: "#e6c05d", id: 96 },
  { name: "Dark Yellow", hex: "#dd982e", id: 161 },
  { name: "Yellow", hex: "#f7d117", id: 3 },
  { name: "Bright Light Yellow", hex: "#f3e055", id: 103 },
  { name: "Light Yellow", hex: "#ffe383", id: 33 },
  { name: "Light Lime", hex: "#ebee8f", id: 35 },
  { name: "Yellowish Green", hex: "#dfeea5", id: 158 },
  { name: "Neon Green", hex: "#bcef66", id: 166 },
  { name: "Medium Lime", hex: "#bdc618", id: 76 },
  { name: "Lime", hex: "#a6ca55", id: 34 },
  { name: "Olive Green", hex: "#7c9051", id: 155 },
  { name: "Dark Green", hex: "#2e5543", id: 80 },
  { name: "Green", hex: "#00642e", id: 6 },
  { name: "Bright Green", hex: "#10cb31", id: 36 },
  { name: "Medium Green", hex: "#62f58e", id: 37 },
  { name: "Light Green", hex: "#a5dbb5", id: 38 },
  { name: "Sand Green", hex: "#76a290", id: 48 },
  { name: "Dark Turquoise", hex: "#008a80", id: 39 },
  { name: "Light Turquoise", hex: "#31b5ca", id: 40 },
  { name: "Aqua", hex: "#b5d3d6", id: 41 },
  { name: "Light Aqua", hex: "#ccffff", id: 152 },
  { name: "Dark Blue", hex: "#143044", id: 63 },
  { name: "Blue", hex: "#0057a6", id: 7 },
  { name: "Dark Azure", hex: "#3399ff", id: 153 },
  { name: "Medium Azure", hex: "#42c0fb", id: 156 },
  { name: "Medium Blue", hex: "#61afff", id: 42 },
  { name: "Maersk Blue", hex: "#6badd6", id: 72 },
  { name: "Bright Light Blue", hex: "#9fc3e9", id: 105 },
  { name: "Light Blue", hex: "#b4d2e3", id: 62 },
  { name: "Sky Blue", hex: "#7dbfdd", id: 87 },
  { name: "Sand Blue", hex: "#5a7184", id: 55 },
  { name: "Blue-Violet", hex: "#506cef", id: 97 },
  { name: "Dark Blue-Violet", hex: "#2032b0", id: 109 },
  { name: "Violet", hex: "#3448a4", id: 43 },
  { name: "Medium Violet", hex: "#9391e4", id: 73 },
  { name: "Light Violet", hex: "#c9cae2", id: 44 },
  { name: "Dark Purple", hex: "#5f2683", id: 89 },
  { name: "Purple", hex: "#a5499c", id: 24 },
  { name: "Light Purple", hex: "#da70d6", id: 93 },
  { name: "Medium Lavender", hex: "#885e9e", id: 157 },
  { name: "Clikits Lavender", hex: "#e0aad9", id: 227 },
  { name: "Lavender", hex: "#b18cbf", id: 154 },
  { name: "Sand Purple", hex: "#b57da5", id: 54 },
  { name: "Magenta", hex: "#b52952", id: 71 },
  { name: "Dark Pink", hex: "#c87080", id: 47 },
  { name: "Medium Dark Pink", hex: "#f785b1", id: 94 },
  { name: "Bright Pink", hex: "#ffbbff", id: 104 },
  { name: "Pink", hex: "#ffc0cb", id: 23 },
  { name: "Light Pink", hex: "#ffe1ff", id: 56 },
  { name: "Neon Yellow", hex: "#fffc00", id: 236 },
  { name: "Pearl Gold", hex: "#e79500", id: 115 },
  { name: "Pearl Dark Gray", hex: "#666660", id: 77 },
  { name: "Flat Silver", hex: "#898788", id: 95 },
  { name: "Medium Tan", hex: "#d9c594", id: 241 },
];

// Colors known to be available as 1x1 round tiles (part #98138).
// Source: BrickLink catalog — 52 solid colors.
const KNOWN_TILE_COLOR_NAMES = new Set([
  "Aqua", "Black", "Blue", "Bright Green", "Bright Light Blue",
  "Bright Light Orange", "Bright Light Yellow", "Bright Pink", "Brown", "Coral",
  "Dark Azure", "Dark Blue", "Dark Bluish Gray", "Dark Brown", "Dark Green",
  "Dark Nougat", "Dark Orange", "Dark Pink", "Dark Purple", "Dark Red",
  "Dark Tan", "Dark Turquoise", "Green", "Lavender", "Light Aqua",
  "Light Bluish Gray", "Light Gray", "Light Green", "Light Nougat", "Light Orange",
  "Light Pink", "Light Turquoise", "Lime", "Magenta", "Medium Azure",
  "Medium Blue", "Medium Lavender", "Medium Nougat", "Medium Orange", "Neon Yellow",
  "Nougat", "Olive Green", "Orange", "Pink", "Red",
  "Reddish Brown", "Salmon", "Sand Blue", "Tan", "White",
  "Yellow", "Yellowish Green",
]);

// Colors known to be available as 1x1 round plates (part #4073).
// Source: BrickLink catalog — 58 solid colors.
const KNOWN_STUD_COLOR_NAMES = new Set([
  "Black", "Blue", "Bright Green", "Bright Light Orange", "Bright Light Yellow",
  "Bright Pink", "Brown", "Clikits Lavender", "Dark Azure", "Dark Blue",
  "Dark Bluish Gray", "Dark Brown", "Dark Gray", "Dark Green", "Dark Nougat",
  "Dark Orange", "Dark Pink", "Dark Purple", "Dark Red", "Dark Tan",
  "Dark Turquoise", "Earth Orange", "Green", "Lavender", "Light Aqua",
  "Light Bluish Gray", "Light Gray", "Light Green", "Light Lime", "Light Nougat",
  "Light Orange", "Lime", "Maersk Blue", "Magenta", "Medium Azure",
  "Medium Dark Pink", "Medium Green", "Medium Lavender", "Medium Lime",
  "Medium Nougat", "Neon Green", "Neon Orange", "Neon Yellow", "Nougat",
  "Olive Green", "Orange", "Pink", "Purple", "Red",
  "Reddish Brown", "Sand Blue", "Sand Green", "Tan", "Very Light Bluish Gray",
  "Very Light Gray", "White", "Yellow", "Yellowish Green",
]);

// No set-based catalogs — only the two BrickLink part catalogs are used.
const LEGO_SET_CATALOGS = [];

// Build lookup maps.
const HEX_TO_COLOR = {};
const ID_TO_COLOR = {};
ALL_BRICKLINK_SOLID_COLORS.forEach((color) => {
  HEX_TO_COLOR[color.hex.toLowerCase()] = color;
  ID_TO_COLOR[color.id] = color;
});

// Build filtered subsets.
const BRICKLINK_TILE_COLORS = ALL_BRICKLINK_SOLID_COLORS
  .filter((c) => KNOWN_TILE_COLOR_NAMES.has(c.name))
  .sort((a, b) => a.name.localeCompare(b.name));

const BRICKLINK_STUD_COLORS = ALL_BRICKLINK_SOLID_COLORS
  .filter((c) => KNOWN_STUD_COLOR_NAMES.has(c.name))
  .sort((a, b) => a.name.localeCompare(b.name));

// Dynamic catalogs (unlimited pieces).
const UNLIMITED = 99999;

const DYNAMIC_CATALOGS = [
  {
    id: "all_tile_colors",
    name: "All Tile Colors (98138)",
    officialName: "BrickLink Tile, Round 1x1 — all solid colors",
    group: "dynamic",
    partNo: "98138",
    studMap: Object.fromEntries(BRICKLINK_TILE_COLORS.map((c) => [c.hex, UNLIMITED])),
  },
  {
    id: "all_stud_colors",
    name: "All Plate Colors (4073)",
    officialName: "BrickLink Plate, Round 1x1 — all solid colors",
    group: "dynamic",
    partNo: "4073",
    studMap: Object.fromEntries(BRICKLINK_STUD_COLORS.map((c) => [c.hex, UNLIMITED])),
  },
];

// Full catalog list.
const ALL_CATALOGS = [...LEGO_SET_CATALOGS, ...DYNAMIC_CATALOGS];

// Utility: get color info from hex.
const getColorByHex = (hex) => HEX_TO_COLOR[hex?.toLowerCase()] || null;
const getColorById = (id) => ID_TO_COLOR[id] || null;

// Build a merged palette from selected catalog IDs.
// Piece counts are summed across selected catalogs.
const buildMergedPalette = (selectedCatalogIds) => {
  const merged = {};
  selectedCatalogIds.forEach((catalogId) => {
    const catalog = ALL_CATALOGS.find((c) => c.id === catalogId);
    if (!catalog) return;
    Object.entries(catalog.studMap).forEach(([hex, count]) => {
      const normalHex = hex.toLowerCase();
      if (!merged[normalHex]) {
        merged[normalHex] = { hex: normalHex, count: 0 };
      }
      merged[normalHex].count += count;
    });
  });

  return Object.values(merged).map((entry) => {
    const colorInfo = getColorByHex(entry.hex);
    return {
      code: colorInfo ? String(colorInfo.id) : "",
      name: colorInfo ? colorInfo.name : entry.hex,
      hex: entry.hex,
      bricklinkId: colorInfo ? colorInfo.id : null,
      availableCount: entry.count,
    };
  }).sort((a, b) => a.name.localeCompare(b.name));
};

// Export to global scope for browser use.
if (typeof window !== "undefined") {
  window.legoColors = {
    ALL_BRICKLINK_SOLID_COLORS,
    BRICKLINK_TILE_COLORS,
    BRICKLINK_STUD_COLORS,
    LEGO_SET_CATALOGS,
    DYNAMIC_CATALOGS,
    ALL_CATALOGS,
    HEX_TO_COLOR,
    ID_TO_COLOR,
    getColorByHex,
    getColorById,
    buildMergedPalette,
    UNLIMITED,
  };
}
