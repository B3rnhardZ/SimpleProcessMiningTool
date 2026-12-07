import { useId, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import "./InfoTooltip.css";

interface Props {
  /** Erklärtext; wird bei Hover und Tastaturfokus angezeigt */
  text: string;
  /** Begriff, der erklärt wird (für Screenreader) */
  term: string;
}

/** Abstand zwischen Symbol und Blase */
const GAP = 6;
/** Mindestabstand der Blase zum Fensterrand */
const MARGIN = 8;

interface Position {
  top: number;
  left: number;
}

/**
 * Position der Blase: über dem Symbol, bei zu wenig Platz darunter;
 * waagerecht mittig zum Symbol, aber innerhalb des Fensters.
 */
export function placeBubble(icon: DOMRect, bubble: { width: number; height: number }, viewportWidth: number): Position {
  const above = icon.top - GAP - bubble.height;
  const top = above >= MARGIN ? above : icon.bottom + GAP;
  const centered = icon.left + icon.width / 2 - bubble.width / 2;
  const left = Math.max(MARGIN, Math.min(centered, viewportWidth - MARGIN - bubble.width));
  return { top, left };
}

/**
 * Info-Symbol (ⓘ) mit kurzer Erklärung eines Fachbegriffs.
 * Die Blase wird über ein Portal in <body> gezeichnet, damit Container mit
 * Scrollbereich (overflow) sie nicht abschneiden.
 */
export function InfoTooltip({ text, term }: Props) {
  const id = useId();
  const iconRef = useRef<HTMLButtonElement>(null);
  const bubbleRef = useRef<HTMLSpanElement>(null);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [position, setPosition] = useState<Position | null>(null);
  const open = hovered || focused;

  useLayoutEffect(() => {
    if (!open) {
      setPosition(null);
      return;
    }
    const update = () => {
      const icon = iconRef.current;
      const bubble = bubbleRef.current;
      if (!icon || !bubble) return;
      setPosition(placeBubble(icon.getBoundingClientRect(), bubble.getBoundingClientRect(), window.innerWidth));
    };
    update();
    // Beim Scrollen (auch in inneren Containern) und bei Größenänderung mitwandern
    window.addEventListener("scroll", update, true);
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update, true);
      window.removeEventListener("resize", update);
    };
  }, [open]);

  const style: CSSProperties = {
    top: position?.top ?? 0,
    left: position?.left ?? 0,
    // Erst sichtbar, wenn die Position berechnet ist
    visibility: open && position ? "visible" : "hidden",
    opacity: open && position ? 1 : 0,
  };

  return (
    <span className="info-tooltip" onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}>
      <button
        ref={iconRef}
        type="button"
        className="info-tooltip__icon"
        aria-label={`Was bedeutet ${term}?`}
        aria-describedby={id}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onKeyDown={(e) => {
          // Mit Escape schließen, ohne den Fokus zu verlieren
          if (e.key === "Escape" && open) {
            e.stopPropagation();
            setHovered(false);
            setFocused(false);
          }
        }}
      >
        i
      </button>
      {createPortal(
        <span ref={bubbleRef} role="tooltip" id={id} className="info-tooltip__bubble" style={style}>
          {text}
        </span>,
        document.body,
      )}
    </span>
  );
}
