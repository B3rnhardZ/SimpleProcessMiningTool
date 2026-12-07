import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MAX_UPLOAD_BYTES } from "../../config";
import { FileDropzone, validateFile } from "./FileDropzone";

function fileOfSize(name: string, size: number): File {
  const file = new File(["x"], name, { type: "text/csv" });
  Object.defineProperty(file, "size", { value: size });
  return file;
}

describe("FileDropzone", () => {
  it("akzeptiert CSV-Dateien bis 10 MB", () => {
    expect(validateFile(fileOfSize("log.CSV", MAX_UPLOAD_BYTES))).toBeNull();
  });

  it("lehnt andere Dateitypen und zu große Dateien ab", () => {
    expect(validateFile(fileOfSize("log.xlsx", 10))).toMatch(/CSV-Datei/);
    expect(validateFile(fileOfSize("log.csv", MAX_UPLOAD_BYTES + 1))).toMatch(/zu groß/);
  });

  it("meldet ungültige Dateien und gibt gültige weiter", () => {
    const onFile = vi.fn();
    render(<FileDropzone onFile={onFile} />);
    const input = screen.getByTestId("file-input");

    fireEvent.change(input, { target: { files: [fileOfSize("bild.png", 10)] } });
    expect(screen.getByRole("alert")).toHaveTextContent("CSV-Datei");
    expect(onFile).not.toHaveBeenCalled();

    const good = fileOfSize("log.csv", 10);
    fireEvent.change(input, { target: { files: [good] } });
    expect(onFile).toHaveBeenCalledWith(good);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});
