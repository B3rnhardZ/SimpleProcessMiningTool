/**
 * Zentrale deutsche Texte der Oberfläche.
 * Alle sichtbaren Texte und Erklärungen (Tooltips) werden hier gepflegt.
 */
import type { ColumnType, Delimiter, Encoding } from "../api/types";

export const texts = {
  app: {
    title: "Process Mining Lernwerkzeug",
    sourceCode: "Quellcode (AGPL-3.0)",
    aiNotice: "Vollständig mit KI erstellt",
    aiNoticeDetail:
      "Dieses Werkzeug wurde vollständig mittels KI (Claude Code von Anthropic) erstellt – " +
      "auf Grundlage einer gemeinsam erarbeiteten Spezifikation und unter menschlicher Anleitung und Prüfung.",
  },
  start: {
    heading: "Willkommen!",
    intro:
      "Process Mining macht sichtbar, wie Abläufe in der Wirklichkeit funktionieren. " +
      "Aus einer Tabelle mit Ereignissen – wer hat wann was gemacht? – entsteht " +
      "automatisch ein Bild des Prozesses.",
  },
  status: {
    checking: "Verbindung zum Server wird geprüft …",
    ok: "Server erreichbar",
    error: "Server nicht erreichbar",
  },
  common: {
    loading: "Bitte warten …",
    cancel: "Abbrechen",
    newFile: "Neue Datei laden",
    back: "Zurück",
  },
  wizard: {
    steps: ["Datei hochladen", "Spalten zuordnen", "Fallattribute (optional)"],
  },
  dropzone: {
    prompt: "CSV-Datei hierher ziehen",
    or: "oder",
    choose: "Datei auswählen",
    hint: "Nur CSV-Dateien, höchstens 10 MB",
    wrongType: "Bitte wähle eine CSV-Datei (Dateiendung .csv).",
    tooLarge: "Die Datei ist zu groß. Erlaubt sind höchstens 10 MB.",
    uploading: "Datei wird gelesen …",
  },
  upload: {
    heading: "Event-Log hochladen",
    intro:
      "Lade eine CSV-Datei mit deinen Ereignissen hoch. Jede Zeile beschreibt ein Ereignis: " +
      "zu welchem Fall es gehört, welche Aktivität stattfand und wann.",
  },
  format: {
    summary: "Erweiterte Einstellungen",
    detected: "Automatisch erkannt",
    encoding: "Zeichenkodierung",
    delimiter: "Trennzeichen",
    hasHeader: "Erste Zeile enthält Spaltennamen",
    encodings: {
      "utf-8": "UTF-8",
      cp1252: "Windows-1252 (Excel unter Windows)",
      "iso-8859-1": "ISO-8859-1 (Latin-1)",
    } satisfies Record<Encoding, string>,
    delimiters: {
      ";": "Semikolon ( ; )",
      ",": "Komma ( , )",
      "\t": "Tabulator",
      "|": "Senkrechter Strich ( | )",
    } satisfies Record<Delimiter, string>,
  },
  preview: {
    heading: "Vorschau",
    rows: (shown: number, total: string) => `Die ersten ${shown} von ${total} Zeilen`,
    skipped: (count: string) => `${count} leere Zeilen werden übersprungen.`,
    types: {
      text: "Text",
      integer: "Ganzzahl",
      decimal: "Dezimalzahl",
      datetime: "Datum/Zeit",
    } satisfies Record<ColumnType, string>,
  },
  mapping: {
    heading: "Spalten zuordnen",
    intro:
      "Wir haben die Spalten bereits vorausgewählt. Bitte prüfe, ob die Zuordnung stimmt.",
    caseId: "Fall-ID",
    activity: "Aktivität",
    timestamp: "Zeitstempel",
    sorting: "Sortierung (optional)",
    none: "– keine –",
    choose: "– bitte wählen –",
    timestampFormat: "Zeitformat",
    ambiguousFormat:
      "Das Datumsformat ist nicht eindeutig (z. B. 03/04/2025 = 3. April oder 4. März?). " +
      "Bitte wähle das richtige Format.",
    notDatetime:
      "In dieser Spalte wurden keine Datums- oder Zeitangaben erkannt. Ist das die richtige Spalte?",
    duplicate: "Jede Spalte darf nur einmal zugeordnet werden.",
    confirm: "Weiter",
  },
  caseAttributes: {
    heading: "Fallattribute hinzufügen (optional)",
    intro:
      "Hast du eine zweite CSV-Datei mit Angaben zu jedem Fall (z. B. Kundentyp oder Umsatz)? " +
      "Dann kannst du sie hier ergänzen und später danach filtern.",
    caseIdColumn: "Spalte mit der Fall-ID",
    match: (percent: string) => `${percent} passend`,
    apply: "Fallattribute übernehmen",
    remove: "Fallattribute entfernen",
    replace: "Andere Datei wählen",
    applied: (withAttr: string, total: string) =>
      `Fallattribute für ${withAttr} von ${total} Fällen übernommen.`,
    skip: "Ohne Fallattribute fortfahren",
    start: "Analyse starten",
  },
  summary: {
    heading: "Import erfolgreich",
    cases: "Fälle",
    events: "Ereignisse",
    activities: "Aktivitäten",
    variants: "Varianten",
    period: "Zeitraum",
    attributes: "Attribute",
    eventLevel: "Ereignis",
    caseLevel: "Fall",
  },
  graph: {
    heading: "Prozessgraph",
    metric: "Kennzahl an den Pfeilen",
    frequency: "Häufigkeit",
    duration: "Dauer",
    durationStat: "Art der Dauer",
    median: "Median",
    mean: "Durchschnitt",
    activities: "Aktivitäten",
    paths: "Pfade",
    resetView: "Ansicht zurücksetzen",
    calculating: "Wird berechnet …",
    hint: "Mausrad: zoomen · Ziehen: verschieben · Klick: Details",
  },
  filters: {
    heading: "Filter",
    toggle: (count: number) => (count ? `Filter (${count})` : "Filter"),
    active: "aktiv",
    apply: "Filter anwenden",
    update: "Filter ändern",
    remove: "Entfernen",
    search: "Suchen …",
    selectAll: "Alle",
    selectNone: "Keine",
    activeFilters: "Aktive Filter",
    clearAll: "Alle Filter entfernen",
    removeChip: (label: string) => `Filter entfernen: ${label}`,
    allCases: (total: string) => `Alle ${total} Fälle`,
    someCases: (shown: string, total: string, percent: string) => `${shown} von ${total} Fällen (${percent})`,
    noCases: "Kein Fall entspricht den gewählten Filtern. Entferne oder ändere einen Filter.",
    timeframe: {
      title: "Zeitraum",
      help: "Nur Fälle aus einem bestimmten Zeitraum betrachten.",
      from: "Von",
      to: "Bis",
      mode: "Welche Fälle?",
      modeOptions: {
        contained: "vollständig im Zeitraum",
        started: "im Zeitraum begonnen",
        completed: "im Zeitraum beendet",
        intersecting: "im Zeitraum aktiv",
      },
      modes: {
        contained: "Zeitraum",
        started: "Begonnen",
        completed: "Beendet",
        intersecting: "Aktiv",
      },
      invalid: "Der Beginn muss vor dem Ende liegen.",
    },
    variants: {
      title: "Varianten",
      help: "Nur die häufigsten Abläufe betrachten – so wird der Graph übersichtlicher.",
      topN: "Anzahl der häufigsten Varianten",
      total: (n: string) => `Insgesamt gibt es ${n} Varianten.`,
      chipTop: (n: number) => (n === 1 ? "Häufigste Variante" : `Top ${n} Varianten`),
      chipSelected: (n: number) => (n === 1 ? "1 ausgewählte Variante" : `${n} ausgewählte Varianten`),
    },
    activities: {
      title: "Aktivitäten",
      help: "Fälle mit oder ohne bestimmte Aktivitäten betrachten oder Aktivitäten ausblenden.",
      mode: "Was soll passieren?",
      modeOptions: {
        contains_any: "Nur Fälle, die eine davon enthalten",
        contains_none: "Nur Fälle, die keine davon enthalten",
        remove_events: "Diese Aktivitäten ausblenden",
      },
      chipModes: {
        contains_any: "Enthält",
        contains_none: "Enthält nicht",
        remove_events: "Ausgeblendet",
      },
      list: "Aktivitäten",
    },
    endpoints: {
      title: "Start- und Endaktivität",
      help: "Nur Fälle, die mit bestimmten Aktivitäten beginnen oder enden.",
      start: "Beginnt mit",
      end: "Endet mit",
      startList: "Beginnt mit",
      endList: "Endet mit",
    },
    duration: {
      title: "Falldauer",
      help: "Nur Fälle mit einer bestimmten Durchlaufzeit (vom ersten bis zum letzten Ereignis).",
      range: (min: string, max: string) => `Die Falldauern liegen zwischen ${min} und ${max}.`,
      min: "Mindestens",
      max: "Höchstens",
      unit: "Einheit",
      units: { minutes: "Minuten", hours: "Stunden", days: "Tage" },
      chip: "Falldauer",
    },
    attribute: {
      title: "Attribute",
      help: "Nur Fälle mit bestimmten Werten, z. B. einem Kundentyp oder einem Umsatzbereich.",
      attribute: "Attribut",
      values: "Werte",
      min: "Mindestens",
      max: "Höchstens",
      range: (min: string, max: string) => `Die Werte liegen zwischen ${min} und ${max}.`,
      scope: "Was behalten?",
      scopeCases: "Ganze Fälle mit passendem Ereignis",
      scopeEvents: "Nur die passenden Ereignisse",
      eventsOnlyShort: "nur Ereignisse",
      none: "Dieses Event-Log hat keine Attribute zum Filtern.",
    },
  },
  details: {
    heading: "Details",
    empty: "Klicke auf eine Aktivität oder einen Pfeil, um Details zu sehen.",
    frequency: "Häufigkeit",
    cases: "Fälle",
    caseShare: "Anteil an allen Fällen",
    predecessors: "Kommt direkt nach",
    successors: "Geht direkt weiter zu",
    none: "–",
    mean: "Dauer Ø",
    median: "Dauer Median",
    min: "Dauer min.",
    max: "Dauer max.",
    noDuration: "Pfeile vom Start oder zum Ende haben keine Dauer.",
    durationExplanation: "Die Dauer ist die Zeit zwischen den beiden Aktivitäten.",
    casesStartHere: (n: string) => `${n} Fälle beginnen hier.`,
    casesEndHere: (n: string) => `${n} Fälle enden hier.`,
  },
  /** Erklärungen zu Fachbegriffen (Tooltips) */
  glossary: {
    eventLog:
      "Ein Event-Log ist eine Tabelle mit Ereignissen aus einem Prozess. Jede Zeile sagt: " +
      "In welchem Fall ist wann welche Aktivität passiert?",
    caseId:
      "Ein Fall ist ein einzelner Durchlauf durch den Prozess, z. B. eine Bestellung. " +
      "Die Fall-ID ordnet jedes Ereignis seinem Fall zu.",
    activity:
      "Eine Aktivität ist ein Prozessschritt, z. B. „Pizza backen“. Sie wird im Prozessgraphen " +
      "als Kästchen dargestellt.",
    timestamp:
      "Der Zeitstempel gibt an, wann ein Ereignis stattgefunden hat. Daraus ergibt sich die " +
      "Reihenfolge der Schritte innerhalb eines Falls.",
    sorting:
      "Haben zwei Ereignisse eines Falls genau denselben Zeitstempel, legt die Sortierspalte fest, " +
      "welches zuerst kam. Ohne sie gilt die Reihenfolge in der Datei.",
    caseAttributes:
      "Fallattribute beschreiben einen ganzen Fall, z. B. den Kundentyp einer Bestellung. " +
      "Sie stehen in einer eigenen Datei mit einer Zeile pro Fall.",
    variant:
      "Eine Variante ist eine bestimmte Reihenfolge von Aktivitäten. Fälle, die genau dieselben " +
      "Schritte in derselben Reihenfolge durchlaufen, gehören zur selben Variante.",
    attribute:
      "Attribute sind zusätzliche Angaben, z. B. Ressource oder Kosten. Sie können später zum " +
      "Filtern genutzt werden.",
    encoding:
      "Legt fest, wie Buchstaben in der Datei gespeichert sind. Werden Umlaute falsch angezeigt " +
      "(z. B. „PrÃ¼fung“), wähle eine andere Kodierung.",
    delimiter: "Das Zeichen, das die Spalten in der CSV-Datei voneinander trennt.",
    dfg:
      "Der Prozessgraph (Directly-Follows-Graph) zeigt, welche Aktivität direkt auf welche folgt. " +
      "Kästchen sind Aktivitäten, Pfeile sind Übergänge. Je dicker ein Pfeil, desto häufiger kommt " +
      "der Übergang vor.",
    metric:
      "Häufigkeit: Wie oft wurde ein Übergang durchlaufen? Dauer: Wie viel Zeit vergeht zwischen den " +
      "beiden Aktivitäten? Lange Wartezeiten werden rot dargestellt.",
    activitySlider:
      "Blendet seltene Aktivitäten aus. Bei 100 % siehst du alle, bei 0 % nur die häufigste. " +
      "So erkennst du zuerst den Kern des Prozesses.",
    filter:
      "Filter grenzen die betrachteten Fälle ein. Der Prozessgraph zeigt dann nur noch diese Fälle. " +
      "Mehrere Filter wirken zusammen: Ein Fall muss alle erfüllen.",
    attributeScope:
      "Ganze Fälle: Es bleiben alle Ereignisse der Fälle, in denen der Wert mindestens einmal vorkommt. " +
      "Nur Ereignisse: Es bleiben nur die Ereignisse mit diesem Wert.",
    pathSlider:
      "Blendet seltene Übergänge aus. Jede Aktivität bleibt trotzdem vom Start aus erreichbar. " +
      "Bei 100 % siehst du alle Übergänge.",
  },
} as const;
