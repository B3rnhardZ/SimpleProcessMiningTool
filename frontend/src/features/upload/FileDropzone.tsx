import { useRef, useState, type DragEvent } from "react";
import { MAX_UPLOAD_BYTES } from "../../config";
import { texts } from "../../texts/de";

interface Props {
  onFile: (file: File) => void;
  busy?: boolean;
}

/** Prüft eine Datei vor dem Upload; liefert eine Fehlermeldung oder null. */
export function validateFile(file: File): string | null {
  if (!file.name.toLowerCase().endsWith(".csv")) return texts.dropzone.wrongType;
  if (file.size > MAX_UPLOAD_BYTES) return texts.dropzone.tooLarge;
  return null;
}

export function FileDropzone({ onFile, busy = false }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const accept = (file: File | undefined) => {
    if (!file) return;
    const problem = validateFile(file);
    setError(problem);
    if (!problem) onFile(file);
  };

  const onDrop = (event: DragEvent) => {
    event.preventDefault();
    setDragging(false);
    if (!busy) accept(event.dataTransfer.files[0]);
  };

  return (
    <div>
      <div
        className={`dropzone${dragging ? " dropzone--active" : ""}`}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
      >
        {busy ? (
          <p className="dropzone__prompt">{texts.dropzone.uploading}</p>
        ) : (
          <>
            <p className="dropzone__prompt">{texts.dropzone.prompt}</p>
            <p className="muted">{texts.dropzone.or}</p>
            <button type="button" className="button button--primary" onClick={() => inputRef.current?.click()}>
              {texts.dropzone.choose}
            </button>
            <p className="dropzone__hint">{texts.dropzone.hint}</p>
          </>
        )}
        <input
          ref={inputRef}
          type="file"
          accept=".csv,text/csv"
          hidden
          data-testid="file-input"
          onChange={(e) => {
            accept(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
      </div>
      {error && (
        <div className="notice notice--error" role="alert">
          {error}
        </div>
      )}
    </div>
  );
}
