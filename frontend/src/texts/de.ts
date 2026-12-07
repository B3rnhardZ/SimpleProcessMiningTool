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
    steps: ["Datei laden", "Spalten zuordnen", "Fallattribute (optional)"],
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
    heading: "Event-Log laden",
    intro:
      "Lade eine CSV-Datei mit deinen Ereignissen hoch oder probiere ein Beispiel aus. Jede Zeile " +
      "beschreibt ein Ereignis: zu welchem Fall es gehört, welche Aktivität stattfand und wann.",
    own: "Eigene Datei hochladen",
  },
  examples: {
    heading: "Beispiel verwenden",
    intro: "Die Beispieldatei wird wie eine hochgeladene Datei behandelt – die Spalten ordnest du danach selbst zu.",
    use: (title: string) => `${title} verwenden`,
    loading: "Beispiel wird geladen …",
    caseHeading: "Beispiel-Fallattribute verwenden",
    caseIntro: (title: string) => `Die passenden Fallattribute zum Beispiel „${title}“.`,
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
    own: "Eigene Falldatei hochladen",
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
    topVariant: "Nur Variante 1",
    topVariantHelp: "Zeigt nur die Aktivitäten und Pfade der häufigsten Variante (Startansicht).",
    zoom: {
      label: "Zoom",
      in: "Vergrößern",
      out: "Verkleinern",
      fit: "Ganzen Graphen einpassen",
    },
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
  tabs: {
    label: "Ansicht",
    variants: "Varianten-Explorer",
    graph: "Prozessgraph",
    conformance: "Soll-/Ist-Vergleich",
  },
  variants: {
    rank: (rank: number) => `Variante ${rank}`,
    cases: (n: string) => `${n} Fälle`,
  },
  explorer: {
    heading: "Varianten",
    listLabel: "Liste der Varianten",
    graphLabel: "Graph der ausgewählten Varianten",
    summary: (variants: string, cases: string) => `${variants} Varianten in ${cases} Fällen.`,
    coverage: (n: number, percent: string) =>
      n === 1 ? `Die häufigste Variante deckt ${percent} der Fälle ab.` : `Die Top ${n} Varianten decken ${percent} der Fälle ab.`,
    selected: (count: number, cases: string, percent: string) =>
      `Ausgewählt: ${count === 1 ? "1 Variante" : `${count} Varianten`} · ${cases} Fälle (${percent})`,
    variant: (rank: number) => `Variante ${rank}`,
    variants: (ranks: string) => `Varianten ${ranks}`,
    select: (rank: number) => `Variante ${rank} anhaken`,
    cases: (n: string) => `${n} Fälle`,
    cumulative: (percent: string) => `kumuliert ${percent}`,
    cumulativeHelp: "Anteil der Fälle, die zu dieser oder einer häufigeren Variante gehören",
    duration: "Durchlaufzeit (Median)",
    activities: (n: number) => (n === 1 ? "1 Aktivität" : `${n} Aktivitäten`),
    paths: (n: number) => (n === 1 ? "1 Pfad" : `${n} Pfade`),
    addedBy: (names: string, what: string) => `Neu durch ${names}: ${what}`,
    nothingNew: (names: string) =>
      `${names} fügt keine neuen Aktivitäten oder Pfade hinzu – sie verändert nur die Häufigkeiten.`,
    removedWith: (names: string, what: string) => `Entfernt mit ${names}: ${what}`,
    nothingRemoved: (names: string) =>
      `Ohne ${names} fällt keine Aktivität und kein Pfad weg – nur die Häufigkeiten ändern sich.`,
    preview: (what: string) => `Würde hinzufügen: ${what}`,
    previewNothing: "Würde nichts Neues hinzufügen – nur die Häufigkeiten ändern sich.",
    empty: "Hake eine Variante an, um ihren Ablauf zu sehen.",
    hint: "Grün = neu hinzugekommen · Maus über einer Variante: Pfad hervorheben",
  },
  conformance: {
    heading: "Soll-/Ist-Vergleich",
    intro:
      "Wähle eine Variante als Soll-Prozess (Referenz). Alle anderen Varianten werden damit verglichen: " +
      "Welche Schritte fehlen, welche kommen hinzu, was passiert in anderer Reihenfolge oder mehrfach?",
    reference: "Referenzvariante (Soll-Prozess)",
    referenceHeading: "Soll-Prozess",
    conforming: "Fälle genau wie Soll",
    meanSimilarity: "Ø Übereinstimmung",
    deviating: "Abweichende Varianten",
    legend: "Legende",
    listHeading: "Abweichende Varianten",
    similarity: (percent: string) => `${percent} Übereinstimmung`,
    showSteps: "Vergleich anzeigen",
    hideSteps: "Vergleich ausblenden",
    kinds: {
      match: "wie Soll",
      missing: "Fehlt",
      extra: "Zusätzlich",
      repeated: "Wiederholt",
      swapped: "Andere Reihenfolge",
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
      "Am Anfang siehst du nur die Aktivitäten der häufigsten Variante (Variante 1). " +
      "Schiebst du den Regler höher, kommen die nächsthäufigen Aktivitäten dazu, bei 100 % siehst du alle. " +
      "Darunter werden auch Aktivitäten von Variante 1 ausgeblendet, die seltensten zuerst.",
    filter:
      "Filter grenzen die betrachteten Fälle ein. Der Prozessgraph zeigt dann nur noch diese Fälle. " +
      "Mehrere Filter wirken zusammen: Ein Fall muss alle erfüllen.",
    explorer:
      "Hake Varianten an, um sie im Graphen rechts zu sehen. Mit jeder weiteren Variante wird der " +
      "Prozess vollständiger – neue Aktivitäten und Pfade werden grün markiert. Fährst du mit der Maus " +
      "über eine Variante, siehst du ihren Weg durch den Graphen.",
    conformance:
      "Conformance Checking prüft, ob die Wirklichkeit dem geplanten Ablauf (Soll-Prozess) entspricht. " +
      "Hier dient eine Variante als Soll; alle anderen werden Schritt für Schritt damit verglichen.",
    reference:
      "Die Referenz ist der Ablauf, so wie er sein sollte. Standardmäßig ist es die häufigste Variante – " +
      "du kannst aber jede andere wählen.",
    conforming: "Anzahl der Fälle, die genau dieselben Schritte in derselben Reihenfolge wie der Soll-Prozess haben.",
    similarity:
      "Wie ähnlich ist eine Variante dem Soll-Prozess? 100 % = identisch, 0 % = kein gemeinsamer Schritt. " +
      "Der Durchschnitt ist nach der Anzahl der Fälle gewichtet.",
    deviationKinds: {
      match: "Dieser Schritt stimmt mit dem Soll-Prozess überein.",
      missing: "Dieser Schritt kommt im Soll-Prozess vor, fehlt aber in der Variante.",
      extra: "Diesen Schritt gibt es im Soll-Prozess gar nicht.",
      repeated: "Dieser Schritt kommt öfter vor als im Soll-Prozess, z. B. weil etwas wiederholt werden musste.",
      swapped: "Dieser Schritt kommt gleich oft vor, aber an einer anderen Stelle im Ablauf.",
    },
    attributeScope:
      "Ganze Fälle: Es bleiben alle Ereignisse der Fälle, in denen der Wert mindestens einmal vorkommt. " +
      "Nur Ereignisse: Es bleiben nur die Ereignisse mit diesem Wert.",
    pathSlider:
      "Am Anfang siehst du nur die Übergänge der häufigsten Variante (Variante 1). " +
      "Schiebst du den Regler höher, kommen die nächsthäufigen Übergänge dazu, bei 100 % siehst du alle. " +
      "Jede Aktivität bleibt immer vom Start aus erreichbar und führt zum Ende.",
  },
} as const;
