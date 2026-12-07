import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import type {
  CaseAttributeAnalysisResponse,
  CaseAttributeConfigResponse,
  ColumnInfo,
  EventLogAnalysisResponse,
  EventLogConfigResponse,
  LogSummary,
} from "../../api/types";
import { api } from "../../api/client";
import { ImportWizard } from "./ImportWizard";

vi.mock("../../api/client", async (importOriginal) => {
  const original = await importOriginal<typeof import("../../api/client")>();
  return {
    ...original,
    api: {
      health: vi.fn().mockResolvedValue({ status: "ok" }),
      deleteSession: vi.fn().mockResolvedValue(undefined),
      uploadEventLog: vi.fn(),
      previewEventLog: vi.fn(),
      configureEventLog: vi.fn(),
      uploadCaseAttributes: vi.fn(),
      previewCaseAttributes: vi.fn(),
      configureCaseAttributes: vi.fn(),
      deleteCaseAttributes: vi.fn().mockResolvedValue(undefined),
    },
  };
});

const mocked = vi.mocked(api);

const column = (name: string, type: ColumnInfo["type"], formats: string[] = []): ColumnInfo => ({
  name,
  type,
  empty_count: 0,
  distinct_count: 2,
  samples: [],
  datetime_formats: formats.map((code) => ({ code, label: code })),
});

const FORMAT = { encoding: "utf-8", delimiter: ";", has_header: true } as const;

const UPLOAD: EventLogAnalysisResponse = {
  session_id: "s1",
  analysis: {
    file_name: "pizzeria.csv",
    format: FORMAT,
    columns: [
      column("Fall_ID", "integer"),
      column("Reihenfolge", "integer"),
      column("Zeitpunkt", "datetime", ["%d/%m/%Y %H:%M", "%m/%d/%Y %H:%M"]),
      column("Aktivität", "text"),
    ],
    preview: [["1", "1", "03/04/2025 10:00", "Bestellung"]],
    row_count: 1,
    skipped_empty_rows: 0,
  },
  suggested_mapping: { case_id: "Fall_ID", activity: "Aktivität", timestamp: "Zeitpunkt", sorting: "Reihenfolge" },
};

const SUMMARY: LogSummary = {
  cases: 1998,
  events: 17297,
  activities: 15,
  variants: 207,
  start: "2018-01-11T12:31:13",
  end: "2018-10-19T01:33:34",
  attributes: [],
};

const CONFIG: EventLogConfigResponse = {
  summary: SUMMARY,
  notices: [{ code: "empty_rows", severity: "info", message: "21 leere Zeilen wurden übersprungen." }],
};

const CASE_ANALYSIS: CaseAttributeAnalysisResponse = {
  analysis: {
    file_name: "faelle.csv",
    format: FORMAT,
    columns: [column("Fall_ID", "integer"), column("Kundentyp", "text")],
    preview: [["1", "Student"]],
    row_count: 1,
    skipped_empty_rows: 0,
  },
  suggested_case_id_column: "Fall_ID",
  match_ratios: { Fall_ID: 1, Kundentyp: 0 },
};

const CASE_CONFIG: CaseAttributeConfigResponse = {
  total_cases: 1998,
  cases_with_attributes: 1998,
  ignored_rows: 0,
  attributes: [{ name: "Kundentyp", type: "text", level: "case" }],
  notices: [],
  summary: { ...SUMMARY, attributes: [{ name: "Kundentyp", type: "text", level: "case" }] },
};

const csvFile = (name: string) => new File(["a;b"], name, { type: "text/csv" });

async function goToMapping() {
  mocked.uploadEventLog.mockResolvedValue(UPLOAD);
  fireEvent.change(screen.getByTestId("file-input"), { target: { files: [csvFile("pizzeria.csv")] } });
  await screen.findByRole("heading", { name: /Spalten zuordnen/ });
}

async function goToCaseAttributes() {
  await goToMapping();
  mocked.configureEventLog.mockResolvedValue(CONFIG);
  fireEvent.click(screen.getByRole("button", { name: "Weiter" }));
  await screen.findByText("Import erfolgreich");
}

beforeEach(() => {
  vi.clearAllMocks();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("ImportWizard", () => {
  it("schlägt die Spaltenzuordnung vor und fragt bei mehrdeutigem Datum nach", async () => {
    render(<ImportWizard onComplete={vi.fn()} />);
    await goToMapping();

    expect(screen.getByLabelText(/^Fall-ID/)).toHaveValue("Fall_ID");
    expect(screen.getByLabelText(/^Aktivität/)).toHaveValue("Aktivität");
    expect(screen.getByLabelText(/^Zeitstempel/)).toHaveValue("Zeitpunkt");
    expect(screen.getByLabelText(/^Sortierung/)).toHaveValue("Reihenfolge");
    expect(screen.getByText(/nicht eindeutig/)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/^Zeitformat/), { target: { value: "%m/%d/%Y %H:%M" } });
    mocked.configureEventLog.mockResolvedValue(CONFIG);
    fireEvent.click(screen.getByRole("button", { name: "Weiter" }));
    await screen.findByText("Import erfolgreich");
    expect(mocked.configureEventLog).toHaveBeenCalledWith(
      "s1",
      FORMAT,
      { case_id: "Fall_ID", activity: "Aktivität", timestamp: "Zeitpunkt", sorting: "Reihenfolge" },
      "%m/%d/%Y %H:%M",
    );
  });

  it("sperrt „Weiter“, wenn eine Spalte doppelt zugeordnet ist", async () => {
    render(<ImportWizard onComplete={vi.fn()} />);
    await goToMapping();
    fireEvent.change(screen.getByLabelText(/^Aktivität/), { target: { value: "Fall_ID" } });
    expect(screen.getByRole("alert")).toHaveTextContent("nur einmal");
    expect(screen.getByRole("button", { name: "Weiter" })).toBeDisabled();
  });

  it("zeigt Fehler des Servers verständlich an", async () => {
    render(<ImportWizard onComplete={vi.fn()} />);
    await goToMapping();
    mocked.configureEventLog.mockRejectedValue(new Error("Nach der Prüfung bleibt kein gültiges Ereignis übrig."));
    fireEvent.click(screen.getByRole("button", { name: "Weiter" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("kein gültiges Ereignis");
  });

  it("kann ohne Fallattribute abgeschlossen werden", async () => {
    const onComplete = vi.fn();
    render(<ImportWizard onComplete={onComplete} />);
    await goToCaseAttributes();
    expect(screen.getByText("17.297")).toBeInTheDocument();
    expect(screen.getByText("21 leere Zeilen wurden übersprungen.")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Analyse starten" }));
    await vi.waitFor(() => expect(onComplete).toHaveBeenCalledWith("s1", SUMMARY));
    expect(mocked.deleteCaseAttributes).not.toHaveBeenCalled();
  });

  it("verknüpft Fallattribute über die vorgeschlagene Fall-ID-Spalte", async () => {
    const onComplete = vi.fn();
    render(<ImportWizard onComplete={onComplete} />);
    await goToCaseAttributes();

    mocked.uploadCaseAttributes.mockResolvedValue(CASE_ANALYSIS);
    fireEvent.change(screen.getByTestId("file-input"), { target: { files: [csvFile("faelle.csv")] } });
    const select = await screen.findByLabelText(/^Spalte mit der Fall-ID/);
    expect(select).toHaveValue("Fall_ID");
    expect(within(select).getByText("Fall_ID (100 % passend)")).toBeInTheDocument();

    mocked.configureCaseAttributes.mockResolvedValue(CASE_CONFIG);
    fireEvent.click(screen.getByRole("button", { name: "Fallattribute übernehmen" }));
    expect(await screen.findByText(/für 1.998 von 1.998 Fällen übernommen/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Analyse starten" }));
    expect(onComplete).toHaveBeenCalledWith("s1", CASE_CONFIG.summary);
  });

  it("löscht die Sitzung, wenn eine neue Datei geladen wird", async () => {
    render(<ImportWizard onComplete={vi.fn()} />);
    await goToMapping();
    fireEvent.click(screen.getByRole("button", { name: "Neue Datei laden" }));
    expect(mocked.deleteSession).toHaveBeenCalledWith("s1");
    expect(await screen.findByText("Event-Log hochladen")).toBeInTheDocument();
  });
});
