#!/usr/bin/env node
// scripts/generate-themes.mjs — generates src/themes.js from vendored VS Code theme JSONs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const VSCODE_DIR = path.join(ROOT, "themes", "vscode");
const OUTPUT = path.join(ROOT, "src", "themes.js");

// ── Theme manifest ──────────────────────────────────────────────────────────
const THEME_MANIFEST = [
  {
    id: "vs-dark",
    label: "Dark Modern (Default Dark)",
    monacoBase: "vs-dark",
    isBuiltIn: true,
    entryFile: "theme-defaults/dark_modern.json",
    includeChain: [
      "theme-defaults/dark_plus.json",
      "theme-defaults/dark_vs.json",
    ],
  },
  {
    id: "vs",
    label: "Light Modern (Default Light)",
    monacoBase: "vs",
    isBuiltIn: true,
    entryFile: "theme-defaults/light_modern.json",
    includeChain: [
      "theme-defaults/light_plus.json",
      "theme-defaults/light_vs.json",
    ],
  },
  {
    id: "hc-black",
    label: "High Contrast Dark",
    monacoBase: "hc-black",
    isBuiltIn: true,
    entryFile: "theme-defaults/hc_black.json",
    includeChain: [],
  },
  {
    id: "hc-light",
    label: "High Contrast Light",
    monacoBase: "hc-light",
    isBuiltIn: true,
    entryFile: "theme-defaults/hc_light.json",
    includeChain: [],
  },
  {
    id: "monokai",
    label: "Monokai",
    monacoBase: "vs-dark",
    isBuiltIn: false,
    entryFile: "theme-monokai/monokai-color-theme.json",
    includeChain: [],
  },
  {
    id: "solarized-dark",
    label: "Solarized Dark",
    monacoBase: "vs-dark",
    isBuiltIn: false,
    entryFile: "theme-solarized-dark/solarized-dark-color-theme.json",
    includeChain: [],
  },
  {
    id: "solarized-light",
    label: "Solarized Light",
    monacoBase: "vs",
    isBuiltIn: false,
    entryFile: "theme-solarized-light/solarized-light-color-theme.json",
    includeChain: [],
  },
  {
    id: "abyss",
    label: "Abyss",
    monacoBase: "vs-dark",
    isBuiltIn: false,
    entryFile: "theme-abyss/abyss-color-theme.json",
    includeChain: [],
  },
  {
    id: "tomorrow-night-blue",
    label: "Tomorrow Night Blue",
    monacoBase: "vs-dark",
    isBuiltIn: false,
    entryFile: "theme-tomorrow-night-blue/tomorrow-night-blue-color-theme.json",
    includeChain: [],
  },
];

// ── JSONC reader ────────────────────────────────────────────────────────────
function stripJsoncComments(text) {
  let result = "";
  let i = 0;
  while (i < text.length) {
    // String literal — copy verbatim
    if (text[i] === '"') {
      result += '"';
      i++;
      while (i < text.length && text[i] !== '"') {
        if (text[i] === "\\") {
          result += text[i++];
        } // escaped char
        result += text[i++];
      }
      if (i < text.length) result += text[i++]; // closing quote
      // Line comment
    } else if (text[i] === "/" && text[i + 1] === "/") {
      while (i < text.length && text[i] !== "\n") i++;
      // Block comment
    } else if (text[i] === "/" && text[i + 1] === "*") {
      i += 2;
      while (i < text.length && !(text[i] === "*" && text[i + 1] === "/")) i++;
      i += 2;
    } else {
      result += text[i++];
    }
  }
  return result;
}

function readJsonc(filePath) {
  let text = fs.readFileSync(filePath, "utf-8");
  text = stripJsoncComments(text);
  text = text.replace(/,\s*([\]}])/g, "$1");
  return JSON.parse(text);
}

// ── Hex normaliser ──────────────────────────────────────────────────────────
function normalizeHex(hex) {
  if (!hex) return hex;
  let h = hex.toLowerCase();
  if (h.length === 9) h = h.slice(0, 7); // #RRGGBBAA → #RRGGBB
  return h;
}

// ── Include-chain resolution ────────────────────────────────────────────────
function resolveTheme(entryFile, includeChain) {
  // Start from the deepest base, layer overrides on top
  const filesToMerge = [...[...includeChain].reverse(), entryFile];

  let mergedColors = {};
  let mergedTokenColors = [];

  for (const relPath of filesToMerge) {
    const fullPath = path.join(VSCODE_DIR, relPath);
    const json = readJsonc(fullPath);

    if (json.colors) {
      mergedColors = { ...mergedColors, ...json.colors };
    }
    if (json.tokenColors) {
      mergedTokenColors = [...mergedTokenColors, ...json.tokenColors];
    }
  }

  return { colors: mergedColors, tokenColors: mergedTokenColors };
}

// ── MUI color extraction ────────────────────────────────────────────────────
function extractMuiColors(colors, monacoBase) {
  const isLight = monacoBase === "vs" || monacoBase === "hc-light";

  const bg = colors["editor.background"] || (isLight ? "#ffffff" : "#1e1e1e");
  const paper =
    colors["sideBar.background"] || colors["panel.background"] || bg;
  const fg =
    colors["foreground"] ||
    colors["editor.foreground"] ||
    (isLight ? "#000000" : "#d4d4d4");
  const accent =
    colors["button.background"] || colors["focusBorder"] || "#0078d4";
  const muiMode = isLight ? "light" : "dark";

  return {
    bg: normalizeHex(bg),
    paper: normalizeHex(paper),
    fg: normalizeHex(fg),
    accent: normalizeHex(accent),
    muiMode,
  };
}

// ── Monaco tokenColors conversion ───────────────────────────────────────────
function convertTokenColors(tokenColors) {
  const rules = [];
  for (const entry of tokenColors) {
    if (!entry.settings) continue;

    const scopes = Array.isArray(entry.scope)
      ? entry.scope
      : entry.scope
        ? [entry.scope]
        : [""];

    const { foreground, fontStyle } = entry.settings;

    for (const scope of scopes) {
      const rule = { token: scope };
      if (foreground) {
        rule.foreground = foreground.replace(/^#/, "").slice(0, 6);
      }
      if (fontStyle) {
        rule.fontStyle = fontStyle;
      }
      rules.push(rule);
    }
  }
  return rules;
}

// ── Code generator ──────────────────────────────────────────────────────────
function generateCode(themes, customThemes) {
  const lines = [
    "/* eslint-disable */",
    "// AUTO-GENERATED by scripts/generate-themes.mjs — DO NOT EDIT MANUALLY",
    "// Re-generate with: npm run generate-themes",
    "",
    `export const THEMES = ${JSON.stringify(themes, null, 2)};`,
    "",
    "export function getTheme(id) {",
    "  return THEMES.find((t) => t.id === id) || THEMES[0];",
    "}",
    "",
    `const CUSTOM_THEMES = ${JSON.stringify(customThemes, null, 2)};`,
    "",
    "export function registerMonacoThemes(monaco) {",
    "  for (const [name, theme] of Object.entries(CUSTOM_THEMES)) {",
    "    monaco.editor.defineTheme(name, theme);",
    "  }",
    "}",
    "",
  ];
  return lines.join("\n");
}

// ── Main ────────────────────────────────────────────────────────────────────
function main() {
  const themes = [];
  const customThemes = {};

  for (const entry of THEME_MANIFEST) {
    const { colors, tokenColors } = resolveTheme(
      entry.entryFile,
      entry.includeChain,
    );
    const mui = extractMuiColors(colors, entry.monacoBase);

    themes.push({
      id: entry.id,
      label: entry.label,
      monaco: entry.id,
      muiMode: mui.muiMode,
      bg: mui.bg,
      paper: mui.paper,
      fg: mui.fg,
      accent: mui.accent,
    });

    if (!entry.isBuiltIn) {
      customThemes[entry.id] = {
        base: entry.monacoBase,
        inherit: true,
        rules: convertTokenColors(tokenColors),
        colors,
      };
    }
  }

  const code = generateCode(themes, customThemes);
  fs.writeFileSync(OUTPUT, code, "utf-8");
  console.log(
    `Generated ${OUTPUT} with ${themes.length} themes (${Object.keys(customThemes).length} custom)`,
  );
}

main();
