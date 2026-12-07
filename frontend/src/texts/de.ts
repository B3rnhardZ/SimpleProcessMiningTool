/**
 * Zentrale deutsche Texte der Oberfläche.
 * Alle sichtbaren Texte und Erklärungen (Tooltips) werden hier gepflegt.
 */
export const texts = {
  app: {
    title: "Process Mining Lernwerkzeug",
    sourceCode: "Quellcode (AGPL-3.0)",
  },
  start: {
    heading: "Willkommen!",
    intro:
      "Process Mining macht sichtbar, wie Abläufe in der Wirklichkeit funktionieren. " +
      "Aus einer Tabelle mit Ereignissen – wer hat wann was gemacht? – entsteht " +
      "automatisch ein Bild des Prozesses.",
    comingSoon: "Der Datei-Upload folgt im nächsten Entwicklungsschritt.",
  },
  status: {
    checking: "Verbindung zum Server wird geprüft …",
    ok: "Server erreichbar",
    error: "Server nicht erreichbar",
  },
} as const;
