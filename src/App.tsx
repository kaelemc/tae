import { useState, useCallback, useEffect, useMemo } from "react";
import {
  AppBar,
  Toolbar,
  Typography,
  Box,
  IconButton,
  Divider,
  TextField,
  Snackbar,
  Alert,
  ThemeProvider,
  createTheme,
  CssBaseline,
  Select,
  MenuItem,
  InputAdornment,
} from "@mui/material";
import type { SelectChangeEvent } from "@mui/material";
import {
  Delete as DeleteIcon,
  ArrowUpward,
  ArrowDownward,
  Terminal as TerminalIcon,
} from "@mui/icons-material";
import Workspace from "./components/Workspace";
import TerminalPreview from "./components/TerminalPreview";
import { canvasToBraille, brailleToPrintf } from "./utils/brailleConverter";
import { THEMES, getTheme } from "./themes";
import type { CanvasElement, BrailleData, TextElement } from "./types";

export default function App() {
  const [themeId, setThemeId] = useState(() => {
    return localStorage.getItem("braille-art-theme") || "vs-dark";
  });

  const selectedTheme = useMemo(() => getTheme(themeId)!, [themeId]);

  const theme = useMemo(
    () =>
      createTheme({
        palette: {
          mode: selectedTheme.muiMode as "light" | "dark",
          primary: { main: selectedTheme.accent },
          background: {
            default: selectedTheme.bg,
            paper: selectedTheme.paper,
          },
          text: {
            primary: selectedTheme.fg,
          },
        },
      }),
    [selectedTheme],
  );

  const handleThemeChange = (e: SelectChangeEvent) => {
    const id = e.target.value;
    setThemeId(id);
    localStorage.setItem("braille-art-theme", id);
  };

  const [elements, setElements] = useState<CanvasElement[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [threshold, setThreshold] = useState(50);
  const [brailleData, setBrailleData] = useState<BrailleData | null>(null);
  const [snackbar, setSnackbar] = useState({ open: false, message: "" });

  const selectedElement = elements.find((el) => el.id === selectedId);
  const isTextSelected = selectedElement?.type === "text";
  const selectedText = isTextSelected ? (selectedElement as TextElement) : null;

  const updateSelectedElement = useCallback(
    (updates: Partial<TextElement>) => {
      if (!selectedId) return;
      setElements((prev) =>
        prev.map((el): CanvasElement => {
          if (el.id !== selectedId || el.type !== "text") return el;
          const updated: TextElement = { ...el, ...updates };
          if ("text" in updates || "fontSize" in updates) {
            const measureCanvas = document.createElement("canvas");
            const ctx = measureCanvas.getContext("2d")!;
            ctx.font = `bold ${updated.fontSize}px sans-serif`;
            const metrics = ctx.measureText(updated.text);
            updated.width = metrics.width;
            updated.height = updated.fontSize * 1.2;
          }
          return updated;
        }),
      );
    },
    [selectedId],
  );

  const handleConvert = useCallback(
    (canvas: HTMLCanvasElement) => {
      if (!canvas) return;
      const data = canvasToBraille(canvas, {
        cols: 80,
        rows: 24,
        threshold,
      });
      setBrailleData(data);
    },
    [threshold],
  );

  const handleAddText = useCallback((pos: { x: number; y: number }) => {
    const fontSize = 24;
    const text = "Text";
    const measureCanvas = document.createElement("canvas");
    const ctx = measureCanvas.getContext("2d")!;
    ctx.font = `bold ${fontSize}px sans-serif`;
    const metrics = ctx.measureText(text);

    const id = Date.now().toString();
    setElements((prev) => [
      ...prev,
      {
        id,
        type: "text" as const,
        text,
        x: pos.x,
        y: pos.y,
        color: "#ffffff",
        fontSize,
        width: metrics.width,
        height: fontSize * 1.2,
      },
    ]);
    setSelectedId(id);
  }, []);

  const handleRequestAddImage = useCallback((pos: { x: number; y: number }) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/*";
    input.multiple = true;
    input.onchange = () => {
      const files = input.files;
      if (!files) return;
      Array.from(files).forEach((file, idx) => {
        const reader = new FileReader();
        reader.onload = (event) => {
          const dataUrl = event.target?.result as string;
          const img = new Image();
          img.onload = () => {
            const maxW = 600;
            const maxH = 400;
            let w = img.naturalWidth;
            let h = img.naturalHeight;
            if (w > maxW || h > maxH) {
              const scale = Math.min(maxW / w, maxH / h);
              w *= scale;
              h *= scale;
            }
            const id = Date.now().toString() + idx;
            setElements((prev) => [
              ...prev,
              {
                id,
                type: "image" as const,
                src: dataUrl,
                x: pos.x - w / 2,
                y: pos.y - h / 2,
                width: w,
                height: h,
              },
            ]);
            setSelectedId(id);
          };
          img.src = dataUrl;
        };
        reader.readAsDataURL(file);
      });
    };
    input.click();
  }, []);

  const handleRequestAddText = useCallback(
    (pos: { x: number; y: number }) => {
      handleAddText(pos);
    },
    [handleAddText],
  );

  const handleDelete = useCallback(() => {
    if (selectedId) {
      setElements((prev) => prev.filter((el) => el.id !== selectedId));
      setSelectedId(null);
    }
  }, [selectedId]);

  const handleMoveUp = () => {
    if (!selectedId) return;
    setElements((prev) => {
      const idx = prev.findIndex((el) => el.id === selectedId);
      if (idx < prev.length - 1) {
        const arr = [...prev];
        [arr[idx], arr[idx + 1]] = [arr[idx + 1]!, arr[idx]!];
        return arr;
      }
      return prev;
    });
  };

  const handleMoveDown = () => {
    if (!selectedId) return;
    setElements((prev) => {
      const idx = prev.findIndex((el) => el.id === selectedId);
      if (idx > 0) {
        const arr = [...prev];
        [arr[idx], arr[idx - 1]] = [arr[idx - 1]!, arr[idx]!];
        return arr;
      }
      return prev;
    });
  };

  const handleCopyPrintf = () => {
    if (!brailleData) return;
    const output = brailleToPrintf(brailleData);
    navigator.clipboard.writeText(output).then(() => {
      setSnackbar({
        open: true,
        message: "Printf commands copied to clipboard!",
      });
    });
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (target.tagName === "INPUT" || target.tagName === "TEXTAREA") return;
      if (e.key === "Delete" || e.key === "Backspace") {
        e.preventDefault();
        handleDelete();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [handleDelete]);

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <Box
        sx={{
          display: "flex",
          flexDirection: "column",
          height: "100vh",
          overflow: "hidden",
        }}
      >
        <AppBar position="static" elevation={1} color="default">
          <Toolbar variant="dense" sx={{ gap: 0.5, minHeight: 48 }}>
            <TerminalIcon sx={{ mr: 0.5 }} />
            <Typography
              variant="h6"
              sx={{ mr: 2, fontWeight: 700, letterSpacing: -0.5 }}
            >
              Terminal Art Editor
            </Typography>

            <Box sx={{ flexGrow: 1 }} />

            <Select
              value={themeId}
              onChange={handleThemeChange}
              size="small"
              variant="outlined"
              sx={{ minWidth: 180, fontSize: "0.8rem" }}
            >
              {THEMES.map((t) => (
                <MenuItem key={t.id} value={t.id} sx={{ fontSize: "0.8rem" }}>
                  {t.label}
                </MenuItem>
              ))}
            </Select>
          </Toolbar>
        </AppBar>

        <Box sx={{ flex: 1, overflow: "hidden", position: "relative" }}>
          <Box
            sx={{
              width: "100%",
              height: "100%",
              p: 2,
              overflow: "auto",
              display: "flex",
              flexDirection: "column",
              alignItems: "flex-start",
              bgcolor: "background.default",
            }}
          >
            {/* Canvas toolbar + canvas wrapper */}
            <Box
              sx={{
                display: "flex",
                flexDirection: "column",
                alignItems: "stretch",
                maxWidth: "100%",
              }}
            >
              <Box
                sx={{
                  display: "flex",
                  alignItems: "center",
                  gap: 1,
                  px: 1.5,
                  py: 0.5,
                  mb: 1,
                  bgcolor: "background.paper",
                  border: 1,
                  borderColor: "divider",
                  borderRadius: 1,
                  height: 60,
                }}
              >
                <IconButton
                  size="small"
                  onClick={handleMoveUp}
                  disabled={!selectedId}
                  title="Move Forward"
                  color="inherit"
                >
                  <ArrowUpward fontSize="small" />
                </IconButton>
                <IconButton
                  size="small"
                  onClick={handleMoveDown}
                  disabled={!selectedId}
                  title="Move Back"
                  color="inherit"
                >
                  <ArrowDownward fontSize="small" />
                </IconButton>
                <IconButton
                  size="small"
                  onClick={handleDelete}
                  disabled={!selectedId}
                  color="error"
                  title="Delete"
                >
                  <DeleteIcon fontSize="small" />
                </IconButton>

                <Divider orientation="vertical" flexItem sx={{ mx: 0.5 }} />

                <TextField
                  size="small"
                  variant="outlined"
                  label="Threshold"
                  defaultValue={threshold}
                  key={`threshold-${threshold}`}
                  onBlur={(e) => {
                    const v = Number(e.target.value);
                    if (!isNaN(v) && v >= 1 && v <= 255) setThreshold(v);
                    else e.target.value = String(threshold);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter")
                      (e.target as HTMLInputElement).blur();
                  }}
                  sx={{
                    width: 90,
                    "& input": { MozAppearance: "textfield" },
                    "& input::-webkit-outer-spin-button, & input::-webkit-inner-spin-button":
                      { WebkitAppearance: "none", margin: 0 },
                  }}
                  slotProps={{
                    htmlInput: { inputMode: "numeric", pattern: "[0-9]*" },
                  }}
                />

                {selectedText && (
                  <>
                    <Divider orientation="vertical" flexItem sx={{ mx: 0.5 }} />

                    <TextField
                      size="small"
                      variant="outlined"
                      label="Size"
                      defaultValue={selectedText.fontSize}
                      key={selectedText.id}
                      onBlur={(e) => {
                        const v = Number(e.target.value);
                        if (!isNaN(v) && v >= 1)
                          updateSelectedElement({ fontSize: v });
                        else
                          e.target.value = String(selectedText?.fontSize ?? 24);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter")
                          (e.target as HTMLInputElement).blur();
                      }}
                      sx={{
                        width: 80,
                        "& input": { MozAppearance: "textfield" },
                        "& input::-webkit-outer-spin-button, & input::-webkit-inner-spin-button":
                          { WebkitAppearance: "none", margin: 0 },
                      }}
                      slotProps={{
                        htmlInput: { inputMode: "numeric", pattern: "[0-9]*" },
                        input: {
                          endAdornment: (
                            <InputAdornment position="end">px</InputAdornment>
                          ),
                        },
                      }}
                    />

                    <input
                      type="color"
                      value={selectedText.color}
                      onChange={(e) =>
                        updateSelectedElement({ color: e.target.value })
                      }
                      title="Text color"
                      style={{
                        width: 32,
                        height: 32,
                        border: "none",
                        cursor: "pointer",
                        background: "none",
                      }}
                    />
                  </>
                )}
              </Box>

              <Workspace
                elements={elements}
                setElements={setElements}
                selectedId={selectedId}
                setSelectedId={setSelectedId}
                onConvert={handleConvert}
                onRequestAddImage={handleRequestAddImage}
                onRequestAddText={handleRequestAddText}
              />
            </Box>
          </Box>

          <TerminalPreview
            brailleData={brailleData}
            onCopyPrintf={handleCopyPrintf}
            themeBg={selectedTheme.bg}
          />
        </Box>

        <Snackbar
          open={snackbar.open}
          autoHideDuration={3000}
          onClose={() => setSnackbar({ ...snackbar, open: false })}
        >
          <Alert
            severity="success"
            onClose={() => setSnackbar({ ...snackbar, open: false })}
          >
            {snackbar.message}
          </Alert>
        </Snackbar>
      </Box>
    </ThemeProvider>
  );
}
