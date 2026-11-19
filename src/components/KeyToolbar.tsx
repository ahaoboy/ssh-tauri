// ── Collapsible virtual keyboard toolbar ────────────────────────────────

import { useCallback, useEffect, useRef, useState } from "react";
import { Box, Button, Stack } from "@mui/material";
import {
  BackspaceOutlined,
  ContentCopy,
  ContentPaste,
  KeyboardArrowDown,
  KeyboardArrowLeft,
  KeyboardArrowRight,
  KeyboardArrowUp,
  KeyboardReturn,
  Tab,
} from "@mui/icons-material";
import { KEY_SEQUENCES } from "../constants/terminal";
import { useTerminalTheme } from "../hooks/useTerminalTheme";
import { readClipboardText } from "../utils/clipboard";

interface KeyDef {
  id: string;
  icon: React.ReactNode;
  label?: string;
  /** Reads the clipboard instead of sending a fixed sequence. */
  paste?: boolean;
}

const KEYS: KeyDef[] = [
  { id: "arrowUp", icon: <KeyboardArrowUp /> },
  { id: "arrowDown", icon: <KeyboardArrowDown /> },
  { id: "arrowLeft", icon: <KeyboardArrowLeft /> },
  { id: "arrowRight", icon: <KeyboardArrowRight /> },
  { id: "tab", icon: <Tab />, label: "Tab" },
  { id: "delete", icon: <BackspaceOutlined />, label: "Del" },
  { id: "enter", icon: <KeyboardReturn />, label: "Enter" },
  { id: "ctrlC", icon: <ContentCopy />, label: "C" },
  { id: "paste", icon: <ContentPaste />, label: "V", paste: true },
];

/** Below this width the keys wrap onto two rows. */
const NARROW_WIDTH = 440;

interface KeyToolbarProps {
  onSendKey: (data: string) => void;
  open: boolean;
}

export default function KeyToolbar({ onSendKey, open }: KeyToolbarProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [narrow, setNarrow] = useState(false);
  const { chrome } = useTerminalTheme();

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) =>
      setNarrow(entry.contentRect.width < NARROW_WIDTH),
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const press = useCallback(
    async (key: KeyDef) => {
      if (!key.paste) {
        const sequence = KEY_SEQUENCES[key.id];
        if (sequence) onSendKey(sequence);
        return;
      }
      try {
        const text = await readClipboardText();
        if (text) onSendKey(text);
      } catch (e) {
        console.warn("Clipboard read failed:", e);
      }
    },
    [onSendKey],
  );

  const renderKey = (key: KeyDef) => (
    <Button
      key={key.id}
      variant="outlined"
      size="small"
      color="inherit"
      onClick={() => void press(key)}
      sx={{
        minWidth: 44,
        minHeight: 40,
        px: 1,
        fontSize: 11,
        fontWeight: 600,
        borderColor: chrome.border,
        color: "text.secondary",
      }}
    >
      {key.icon}
      {key.label && (
        <Box component="span" sx={{ ml: 0.5 }}>
          {key.label}
        </Box>
      )}
    </Button>
  );

  const rows = narrow ? [KEYS.slice(0, 6), KEYS.slice(6)] : [KEYS];

  return (
    <Box
      ref={containerRef}
      sx={{
        borderBottom: 1,
        borderColor: "divider",
        bgcolor: chrome.bg,
        backdropFilter: "blur(8px)",
      }}
    >
      {open &&
        rows.map((row, index) => (
          <Stack
            key={index}
            direction="row"
            spacing={0.8}
            sx={{
              px: 1.5,
              pt: index === 0 ? 1.5 : 0,
              pb: index === rows.length - 1 ? 1.5 : 0.5,
              justifyContent: "center",
              flexWrap: "wrap",
            }}
          >
            {row.map(renderKey)}
          </Stack>
        ))}
    </Box>
  );
}
