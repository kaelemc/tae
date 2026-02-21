import { useState, useRef, useCallback, useMemo } from "react";
import { Box, Typography, IconButton, Slider, Divider } from "@mui/material";
import { ContentCopy as CopyIcon } from "@mui/icons-material";
import type { BrailleData } from "../types";

interface TerminalPreviewProps {
  brailleData: BrailleData | null;
  onCopyPrintf: () => void;
  themeBg: string;
}

export default function TerminalPreview({
  brailleData,
  onCopyPrintf,
  themeBg,
}: TerminalPreviewProps) {
  const [bgOpacity, setBgOpacity] = useState(1.0);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const dragInfo = useRef<{ startX: number; startY: number } | null>(null);

  const handleMouseDown = useCallback(
    (e: React.MouseEvent) => {
      const target = e.target as HTMLElement;
      if (target.closest("input, .MuiSlider-root, button")) return;
      e.preventDefault();
      dragInfo.current = {
        startX: e.clientX - offset.x,
        startY: e.clientY - offset.y,
      };

      const onMouseMove = (e: MouseEvent) => {
        setOffset({
          x: e.clientX - dragInfo.current!.startX,
          y: e.clientY - dragInfo.current!.startY,
        });
      };

      const onMouseUp = () => {
        dragInfo.current = null;
        document.removeEventListener("mousemove", onMouseMove);
        document.removeEventListener("mouseup", onMouseUp);
      };

      document.addEventListener("mousemove", onMouseMove);
      document.addEventListener("mouseup", onMouseUp);
    },
    [offset],
  );

  const content = useMemo(() => {
    if (!brailleData || brailleData.length === 0) return null;

    return brailleData.map((row, rowIdx) => {
      const spans: { color: string | null; text: string }[] = [];
      let currentColor: string | null = null;
      let currentChars = "";

      for (const { char, color } of row) {
        const colorStr =
          char === "\u2800"
            ? "transparent"
            : `rgb(${color.r},${color.g},${color.b})`;

        if (colorStr !== currentColor) {
          if (currentChars) {
            spans.push({ color: currentColor, text: currentChars });
          }
          currentColor = colorStr;
          currentChars = char;
        } else {
          currentChars += char;
        }
      }
      if (currentChars) {
        spans.push({ color: currentColor, text: currentChars });
      }

      return (
        <div key={rowIdx}>
          {spans.map((span, i) => (
            <span key={i} style={{ color: span.color ?? undefined }}>
              {span.text}
            </span>
          ))}
        </div>
      );
    });
  }, [brailleData]);

  return (
    <Box
      sx={{
        position: "absolute",
        right: 24,
        bottom: 24,
        transform: `translate(${offset.x}px, ${offset.y}px)`,
        width: 600,
        height: 400,
        overflow: "hidden",
        borderRadius: "10px",
        boxShadow: "0 8px 32px rgba(0,0,0,0.4)",
        display: "flex",
        flexDirection: "column",
        zIndex: 1000,
        border: 1,
        borderColor: "divider",
      }}
    >
      {/* Title bar */}
      <Box
        onMouseDown={handleMouseDown}
        sx={{
          display: "flex",
          alignItems: "center",
          gap: 1,
          px: 1.5,
          py: 0.75,
          bgcolor: "background.paper",
          cursor: "grab",
          userSelect: "none",
          flexShrink: 0,
          borderBottom: 1,
          borderColor: "divider",
          "&:active": { cursor: "grabbing" },
        }}
      >
        {/* Traffic light dots */}
        <Box sx={{ display: "flex", gap: 0.75, mr: 1 }}>
          <Box
            sx={{
              width: 12,
              height: 12,
              borderRadius: "50%",
              bgcolor: "#ff5f57",
            }}
          />
          <Box
            sx={{
              width: 12,
              height: 12,
              borderRadius: "50%",
              bgcolor: "#febc2e",
            }}
          />
          <Box
            sx={{
              width: 12,
              height: 12,
              borderRadius: "50%",
              bgcolor: "#28c840",
            }}
          />
        </Box>

        <Typography
          variant="caption"
          sx={{ fontWeight: 600, fontSize: "0.8rem" }}
        >
          Terminal
        </Typography>
        <Typography
          variant="caption"
          sx={{ fontSize: "0.65rem", opacity: 0.5 }}
        >
          80x24
        </Typography>

        <Box sx={{ display: "flex", alignItems: "center", gap: 1, ml: "auto" }}>
          <Typography
            variant="caption"
            sx={{ fontSize: "0.7rem", opacity: 0.7, whiteSpace: "nowrap" }}
          >
            Opacity
          </Typography>
          <Slider
            value={bgOpacity}
            onChange={(_, v) => setBgOpacity(v as number)}
            min={0}
            max={1}
            step={0.05}
            size="small"
            sx={{ width: 50, mx: 0.5 }}
          />

          <Divider orientation="vertical" flexItem />

          <IconButton
            size="small"
            onClick={onCopyPrintf}
            disabled={!brailleData}
            title="Copy printf output"
            color="inherit"
          >
            <CopyIcon sx={{ fontSize: 16 }} />
          </IconButton>
        </Box>
      </Box>

      {/* Content area */}
      <div style={{ flex: 1, position: "relative", overflow: "hidden" }}>
        {/* Blur layer — always active */}
        <div
          style={{
            position: "absolute",
            inset: 0,
            backdropFilter: "blur(20px)",
            WebkitBackdropFilter: "blur(20px)",
          }}
        />
        {/* Color layer — opacity slider controls this */}
        <div
          style={{
            position: "absolute",
            inset: 0,
            backgroundColor: themeBg || "#000000",
            opacity: bgOpacity,
          }}
        />
        {/* Text layer */}
        <div
          style={{
            position: "relative",
            height: "100%",
            fontFamily:
              '"JetBrains Mono", "Courier New", Consolas, Monaco, monospace',
            fontFeatureSettings: '"liga" 0, "calt" 0',
            fontSize: "13px",
            lineHeight: 1.0,
            letterSpacing: 0,
            whiteSpace: "pre",
            padding: 12,
            userSelect: "text",
          }}
        >
          {content || (
            <Typography
              sx={{
                color: "text.disabled",
                fontFamily: "inherit",
                fontSize: "inherit",
              }}
            >
              Preview will appear here...
            </Typography>
          )}
        </div>
      </div>
    </Box>
  );
}
