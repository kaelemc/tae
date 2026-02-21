import { useRef, useEffect, useState, useCallback } from "react";
import {
  Box,
  Typography,
  Menu,
  MenuItem,
  ListItemIcon,
  ListItemText,
  useTheme,
} from "@mui/material";
import {
  Image as ImageIcon,
  TextFields as TextIcon,
} from "@mui/icons-material";
import {
  Stage,
  Layer,
  Image as KonvaImage,
  Text as KonvaText,
  Transformer,
} from "react-konva";
import useImage from "use-image";
import Konva from "konva";
import type { CanvasElement, ImageElement, TextElement } from "../types";

const COLS = 80;
const ROWS = 24;
const DISPLAY_WIDTH = COLS * 2 * 5;
const DISPLAY_HEIGHT = ROWS * 4 * 5;

// ── Sub-components for Konva shapes ──────────────────────────────────

interface CanvasImageProps {
  el: ImageElement;
  onSelect: () => void;
  onChange: (updates: Partial<ImageElement>) => void;
}

function CanvasImageShape({ el, onSelect, onChange }: CanvasImageProps) {
  const [img] = useImage(el.src);
  const shapeRef = useRef<Konva.Image>(null);

  return (
    <KonvaImage
      ref={shapeRef}
      id={el.id}
      image={img}
      x={el.x}
      y={el.y}
      width={el.width}
      height={el.height}
      draggable
      onClick={onSelect}
      onTap={onSelect}
      onDragEnd={(e) => {
        onChange({ x: e.target.x(), y: e.target.y() });
      }}
      onTransformEnd={() => {
        const node = shapeRef.current;
        if (!node) return;
        const scaleX = node.scaleX();
        const scaleY = node.scaleY();
        node.scaleX(1);
        node.scaleY(1);
        onChange({
          x: node.x(),
          y: node.y(),
          width: Math.max(20, node.width() * scaleX),
          height: Math.max(20, node.height() * scaleY),
        });
      }}
    />
  );
}

interface CanvasTextProps {
  el: TextElement;
  isEditing: boolean;
  onSelect: () => void;
  onChange: (updates: Partial<TextElement>) => void;
  onDblClick: () => void;
}

function CanvasTextShape({
  el,
  isEditing,
  onSelect,
  onChange,
  onDblClick,
}: CanvasTextProps) {
  const shapeRef = useRef<Konva.Text>(null);

  return (
    <KonvaText
      ref={shapeRef}
      id={el.id}
      text={el.text}
      x={el.x}
      y={el.y}
      fontSize={el.fontSize}
      fontStyle="bold"
      fontFamily="sans-serif"
      fill={el.color}
      width={el.width}
      height={el.height}
      visible={!isEditing}
      draggable
      onClick={onSelect}
      onTap={onSelect}
      onDblClick={onDblClick}
      onDblTap={onDblClick}
      onDragEnd={(e) => {
        onChange({ x: e.target.x(), y: e.target.y() });
      }}
      onTransformEnd={() => {
        const node = shapeRef.current;
        if (!node) return;
        const scaleX = node.scaleX();
        const scaleY = node.scaleY();
        node.scaleX(1);
        node.scaleY(1);
        onChange({
          x: node.x(),
          y: node.y(),
          width: Math.max(20, node.width() * scaleX),
          height: Math.max(20, node.height() * scaleY),
          fontSize: Math.max(1, Math.round(el.fontSize * scaleY)),
        });
      }}
    />
  );
}

// ── Main Workspace component ─────────────────────────────────────────

interface WorkspaceProps {
  elements: CanvasElement[];
  setElements: React.Dispatch<React.SetStateAction<CanvasElement[]>>;
  selectedId: string | null;
  setSelectedId: React.Dispatch<React.SetStateAction<string | null>>;
  onConvert: (canvas: HTMLCanvasElement) => void;
  onRequestAddImage: (pos: { x: number; y: number }) => void;
  onRequestAddText: (pos: { x: number; y: number }) => void;
}

export default function Workspace({
  elements,
  setElements,
  selectedId,
  setSelectedId,
  onConvert,
  onRequestAddImage,
  onRequestAddText,
}: WorkspaceProps) {
  const theme = useTheme();
  const layerRef = useRef<Konva.Layer>(null);
  const trRef = useRef<Konva.Transformer>(null);
  const stageRef = useRef<Konva.Stage>(null);
  const conversionTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [contextMenu, setContextMenu] = useState<{
    mouseX: number;
    mouseY: number;
    canvasX: number;
    canvasY: number;
  } | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);

  // Attach transformer to selected node
  useEffect(() => {
    if (!trRef.current || !layerRef.current) return;
    if (selectedId) {
      const node = layerRef.current.findOne("#" + selectedId);
      if (node) {
        trRef.current.nodes([node]);
        trRef.current.getLayer()?.batchDraw();
        return;
      }
    }
    trRef.current.nodes([]);
    trRef.current.getLayer()?.batchDraw();
  }, [selectedId, elements]);

  // Trigger braille conversion on element changes
  const triggerConversion = useCallback(() => {
    if (conversionTimer.current) clearTimeout(conversionTimer.current);
    conversionTimer.current = setTimeout(() => {
      const layer = layerRef.current;
      if (!layer) return;

      // Hide transformer during export
      const tr = trRef.current;
      const trWasVisible = tr?.visible() ?? false;
      tr?.visible(false);

      const konvaCanvas = layer.toCanvas({ pixelRatio: 1 });

      tr?.visible(trWasVisible);

      // Draw onto black-filled offscreen canvas
      const offscreen = document.createElement("canvas");
      offscreen.width = DISPLAY_WIDTH;
      offscreen.height = DISPLAY_HEIGHT;
      const ctx = offscreen.getContext("2d")!;
      ctx.fillStyle = "#000000";
      ctx.fillRect(0, 0, DISPLAY_WIDTH, DISPLAY_HEIGHT);
      ctx.drawImage(konvaCanvas, 0, 0);

      onConvert(offscreen);
    }, 120);
  }, [onConvert]);

  useEffect(() => {
    triggerConversion();
    return () => {
      if (conversionTimer.current) clearTimeout(conversionTimer.current);
    };
  }, [triggerConversion, elements]);

  const handleChange = useCallback(
    (id: string, updates: Partial<CanvasElement>) => {
      setElements((prev) =>
        prev.map((el): CanvasElement => {
          if (el.id !== id) return el;
          if (el.type === "text") return { ...el, ...updates } as TextElement;
          return { ...el, ...updates } as ImageElement;
        }),
      );
    },
    [setElements],
  );

  const handleStageClick = useCallback(
    (e: Konva.KonvaEventObject<MouseEvent | TouchEvent>) => {
      if (e.target === e.target.getStage()) {
        setSelectedId(null);
      }
    },
    [setSelectedId],
  );

  const handleContextMenu = useCallback(
    (e: Konva.KonvaEventObject<PointerEvent>) => {
      e.evt.preventDefault();
      e.evt.stopPropagation();
      const stage = stageRef.current;
      if (!stage) return;
      const pos = stage.getPointerPosition();
      if (!pos) return;
      setContextMenu(null);
      requestAnimationFrame(() => {
        setContextMenu({
          mouseX: e.evt.clientX,
          mouseY: e.evt.clientY,
          canvasX: pos.x,
          canvasY: pos.y,
        });
      });
    },
    [],
  );

  const closeContextMenu = () => setContextMenu(null);

  // Text editing overlay
  const handleTextDblClick = useCallback(
    (id: string) => {
      setSelectedId(id);
      setEditingId(id);
    },
    [setSelectedId],
  );

  const commitEdit = useCallback(
    (value: string) => {
      if (!editingId) return;
      setElements((prev) =>
        prev.map((el): CanvasElement => {
          if (el.id !== editingId || el.type !== "text") return el;
          const measureCanvas = document.createElement("canvas");
          const ctx = measureCanvas.getContext("2d")!;
          ctx.font = `bold ${el.fontSize}px sans-serif`;
          const metrics = ctx.measureText(value);
          return {
            ...el,
            text: value,
            width: metrics.width,
            height: el.fontSize * 1.2,
          } as TextElement;
        }),
      );
      setEditingId(null);
    },
    [editingId, setElements],
  );

  const getEditingOverlayStyle = useCallback((): React.CSSProperties | null => {
    if (!editingId || !stageRef.current) return null;
    const el = elements.find((e) => e.id === editingId);
    if (!el || el.type !== "text") return null;
    const container = stageRef.current.container();
    const rect = container.getBoundingClientRect();
    const scale = rect.width / DISPLAY_WIDTH;
    return {
      position: "absolute",
      left: el.x * scale,
      top: el.y * scale,
      fontSize: el.fontSize * scale,
      fontWeight: "bold",
      fontFamily: "sans-serif",
      color: el.color,
      background: "transparent",
      border: "none",
      outline: "none",
      padding: 0,
      margin: 0,
      lineHeight: 1.2,
      minWidth: 20,
      zIndex: 10,
    };
  }, [editingId, elements]);

  // Drag & drop from OS
  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "copy";
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      const files = e.dataTransfer.files;
      if (!files || files.length === 0) return;

      const stage = stageRef.current;
      if (!stage) return;
      const container = stage.container();
      const rect = container.getBoundingClientRect();
      const scaleX = DISPLAY_WIDTH / rect.width;
      const scaleY = DISPLAY_HEIGHT / rect.height;
      const dropX = (e.clientX - rect.left) * scaleX;
      const dropY = (e.clientY - rect.top) * scaleY;

      Array.from(files).forEach((file, idx) => {
        if (!file.type.startsWith("image/")) return;
        const reader = new FileReader();
        reader.onload = (event) => {
          const dataUrl = event.target?.result as string;
          const img = new Image();
          img.onload = () => {
            const maxW = DISPLAY_WIDTH * 0.8;
            const maxH = DISPLAY_HEIGHT * 0.8;
            let w = img.naturalWidth;
            let h = img.naturalHeight;
            if (w > maxW || h > maxH) {
              const s = Math.min(maxW / w, maxH / h);
              w *= s;
              h *= s;
            }
            const id = Date.now().toString() + idx;
            setElements((prev) => [
              ...prev,
              {
                id,
                type: "image" as const,
                src: dataUrl,
                x: dropX - w / 2,
                y: dropY - h / 2,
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
    },
    [setElements, setSelectedId],
  );

  return (
    <Box
      sx={{ position: "relative", display: "inline-block", overflow: "hidden" }}
      onDragOver={handleDragOver}
      onDrop={handleDrop}
    >
      <Stage
        ref={stageRef}
        width={DISPLAY_WIDTH}
        height={DISPLAY_HEIGHT}
        onClick={handleStageClick}
        onTap={handleStageClick}
        onContextMenu={handleContextMenu}
        style={{
          display: "block",
          maxWidth: "100%",
          border: `1px solid ${theme.palette.divider}`,
          borderRadius: 4,
          background: theme.palette.background.default,
        }}
      >
        <Layer ref={layerRef}>
          {elements.map((el) =>
            el.type === "image" ? (
              <CanvasImageShape
                key={el.id}
                el={el}
                onSelect={() => setSelectedId(el.id)}
                onChange={(updates) => handleChange(el.id, updates)}
              />
            ) : (
              <CanvasTextShape
                key={el.id}
                el={el}
                isEditing={editingId === el.id}
                onSelect={() => setSelectedId(el.id)}
                onChange={(updates) => handleChange(el.id, updates)}
                onDblClick={() => handleTextDblClick(el.id)}
              />
            ),
          )}
          {selectedId && (
            <Transformer
              ref={trRef}
              boundBoxFunc={(_oldBox, newBox) => {
                if (
                  Math.abs(newBox.width) < 20 ||
                  Math.abs(newBox.height) < 20
                ) {
                  return _oldBox;
                }
                return newBox;
              }}
            />
          )}
        </Layer>
      </Stage>

      {editingId &&
        (() => {
          const style = getEditingOverlayStyle();
          const el = elements.find((e) => e.id === editingId);
          if (!style || !el || el.type !== "text") return null;
          return (
            <textarea
              autoFocus
              defaultValue={el.text}
              style={style}
              onBlur={(e) => commitEdit(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  commitEdit((e.target as HTMLTextAreaElement).value);
                  e.preventDefault();
                }
                if (e.key === "Escape") setEditingId(null);
                e.stopPropagation();
              }}
            />
          );
        })()}

      {elements.length === 0 && (
        <Typography
          sx={{
            position: "absolute",
            top: "50%",
            left: "50%",
            transform: "translate(-50%, -50%)",
            color: "text.disabled",
            pointerEvents: "none",
            textAlign: "center",
            fontSize: 16,
            lineHeight: 1.8,
          }}
        >
          Right-click to add elements
          <br />
          or drop images here
        </Typography>
      )}

      <Menu
        open={contextMenu !== null}
        onClose={closeContextMenu}
        anchorReference="anchorPosition"
        anchorPosition={
          contextMenu
            ? { top: contextMenu.mouseY, left: contextMenu.mouseX }
            : undefined
        }
      >
        <MenuItem
          onClick={() => {
            onRequestAddImage({
              x: contextMenu!.canvasX,
              y: contextMenu!.canvasY,
            });
            closeContextMenu();
          }}
        >
          <ListItemIcon>
            <ImageIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText>Add Image</ListItemText>
        </MenuItem>
        <MenuItem
          onClick={() => {
            onRequestAddText({
              x: contextMenu!.canvasX,
              y: contextMenu!.canvasY,
            });
            closeContextMenu();
          }}
        >
          <ListItemIcon>
            <TextIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText>Add Text</ListItemText>
        </MenuItem>
      </Menu>
    </Box>
  );
}
