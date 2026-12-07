import type { GraphStats } from "../../api/types";
import { InfoTooltip } from "../../components/InfoTooltip";
import { texts } from "../../texts/de";
import { formatNumber } from "../../utils/format";
import type { DurationStat, Metric, MetricSettings } from "./graphModel";

const t = texts.graph;

interface MetricProps {
  settings: MetricSettings;
  onChange: (settings: MetricSettings) => void;
}

/** Umschalter Häufigkeit / Dauer (Segment-Schalter) und Auswahl Durchschnitt / Median */
export function MetricToggle({ settings, onChange }: MetricProps) {
  const options: { value: Metric; label: string }[] = [
    { value: "frequency", label: t.frequency },
    { value: "duration", label: t.duration },
  ];
  return (
    <div className="metric-toggle">
      <div className="segmented" role="radiogroup" aria-label={t.metric}>
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={settings.metric === o.value}
            className={`segmented__option${settings.metric === o.value ? " segmented__option--active" : ""}`}
            onClick={() => onChange({ ...settings, metric: o.value })}
          >
            {o.label}
          </button>
        ))}
      </div>
      <InfoTooltip term={t.metric} text={texts.glossary.metric} />
      {settings.metric === "duration" && (
        <select
          aria-label={t.durationStat}
          value={settings.durationStat}
          onChange={(e) => onChange({ ...settings, durationStat: e.target.value as DurationStat })}
        >
          <option value="median">{t.median}</option>
          <option value="mean">{t.mean}</option>
        </select>
      )}
    </div>
  );
}

interface SliderProps {
  label: string;
  help: string;
  value: number;
  onChange: (value: number) => void;
  shown: number;
  total: number;
}

function DetailSlider({ label, help, value, onChange, shown, total }: SliderProps) {
  return (
    <div className="detail-slider">
      <span className="detail-slider__label">
        {label}
        <InfoTooltip term={label} text={help} />
      </span>
      <input
        type="range"
        min={0}
        max={100}
        step={1}
        value={Math.round(value * 100)}
        aria-label={label}
        aria-valuetext={`${Math.round(value * 100)} %`}
        onChange={(e) => onChange(Number(e.target.value) / 100)}
      />
      <span className="detail-slider__value">{Math.round(value * 100)} %</span>
      <span className="detail-slider__count">
        {formatNumber(shown)}/{formatNumber(total)}
      </span>
    </div>
  );
}

interface ThresholdProps {
  activityThreshold: number;
  pathThreshold: number;
  onActivityChange: (value: number) => void;
  onPathChange: (value: number) => void;
  stats: GraphStats | null;
}

/** Detailgrad-Regler für Aktivitäten und Pfade */
export function ThresholdSliders({ activityThreshold, pathThreshold, onActivityChange, onPathChange, stats }: ThresholdProps) {
  return (
    <div className="threshold-sliders">
      <DetailSlider
        label={t.activities}
        help={texts.glossary.activitySlider}
        value={activityThreshold}
        onChange={onActivityChange}
        shown={stats?.activities_shown ?? 0}
        total={stats?.activities_total ?? 0}
      />
      <DetailSlider
        label={t.paths}
        help={texts.glossary.pathSlider}
        value={pathThreshold}
        onChange={onPathChange}
        shown={stats?.paths_shown ?? 0}
        total={stats?.paths_total ?? 0}
      />
    </div>
  );
}
