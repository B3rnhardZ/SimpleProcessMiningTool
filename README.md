# SimpleProcessMiningTool

> [!IMPORTANT]
> **Dieses Projekt wurde vollständig mittels KI erstellt.**
> Quellcode, Tests, Konfiguration und Dokumentation wurden von der KI
> [Claude Code](https://claude.com/claude-code) (Anthropic) erzeugt – auf Grundlage einer
> gemeinsam mit dem Projektverantwortlichen erarbeiteten Spezifikation und unter dessen Anleitung
> und Prüfung. Die Commits sind entsprechend mit `Co-Authored-By: Claude` gekennzeichnet.

Ein einfaches, webbasiertes Process-Mining-Werkzeug, das **Schülerinnen und Schülern sowie
Einsteigern** das Thema Process Mining praktisch näherbringt: Event-Log als CSV hochladen,
Spalten zuordnen und den entdeckten Prozess interaktiv als Graph erkunden.

> Status: MVP-Funktionsumfang vollständig umgesetzt.

## Funktionen (MVP)

- ✅ CSV-Upload mit automatischer Erkennung von Format und Datentypen
- ✅ Zuordnung von Fall-ID, Aktivität und Zeitstempel; optional Fallattribute als zweite CSV
- ✅ Mitgeliefertes Beispiel „Pizzeria“ (Bestellungen, 1.998 Fälle) – im Dateiladen-Dialog
  wählbar, inklusive passender Fallattribute (`backend/app/examples/`)
- ✅ Interaktiver Prozessgraph (Directly-Follows-Graph) mit Detailgrad-Reglern, Umschaltung
  Häufigkeit/Dauer und Detailbereich
- ✅ Filter (Zeitraum, Varianten, Aktivitäten, Start-/Endaktivität, Falldauer, Attribute)
- ✅ Varianten-Explorer: Varianten anhaken und im eigenen Graphen sehen, welche Aktivitäten
  und Pfade jede weitere Variante hinzufügt (grün markiert)
- ✅ Einfacher Soll-/Ist-Vergleich gegen eine frei wählbare Referenzvariante
- ✅ Deutsche Oberfläche mit Erklärungen zu allen Fachbegriffen

Keine Anmeldung, keine dauerhafte Speicherung: Hochgeladene Daten liegen nur im
Arbeitsspeicher und werden nach 120 Minuten Inaktivität automatisch gelöscht.

## Aufbau

| Teil | Technik |
|---|---|
| `backend/` | Python, FastAPI, pandas, [pm4py](https://github.com/process-intelligence-solutions/pm4py) |
| `frontend/` | React, TypeScript, Vite, Cytoscape.js |
| Betrieb | Docker Compose (nginx liefert das Frontend aus und leitet `/api` an das Backend weiter) |

## Starten mit Docker

```bash
docker compose up --build
```

Danach ist das Tool unter <http://localhost:8080> erreichbar.

## Lokale Entwicklung

Voraussetzungen: Python 3.11–3.13, Node.js 18 oder neuer.

**Backend**

```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate   –   Linux/macOS: source .venv/bin/activate
pip install -e ".[dev]"
uvicorn app.main:app --reload       # http://localhost:8000/api/docs
pytest
```

**Frontend**

```bash
cd frontend
npm install
npm run dev                         # http://localhost:5173 (leitet /api an Port 8000 weiter)
npm test
```

## Konfiguration

Das Backend liest Umgebungsvariablen mit dem Präfix `SPM_`:

| Variable | Standard | Bedeutung |
|---|---|---|
| `SPM_SESSION_TTL_MINUTES` | `120` | Löschung der Daten nach Inaktivität |
| `SPM_MAX_UPLOAD_BYTES` | `10485760` | Maximale Dateigröße (10 MB) |
| `SPM_MAX_ROWS` | `50000` | Maximale Zeilenzahl je CSV |

## Lizenz

[GNU Affero General Public License v3.0](LICENSE)
