import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronRight, RotateCcw } from 'lucide-react';
import { api, errorMessage, type Camera, type ImageSettings } from '../api/client';
import { useCameraStore } from '../store/cameraStore';
import { toast } from '../store/toastStore';

const SAVE_DELAY_MS = 250;

const neutral: ImageSettings = {
  lensPosition: null,
  ev: 0,
  awb: 'auto',
  brightness: 0,
  contrast: 1,
  saturation: 1,
  sharpness: 1,
  gain: null
};

const AWB_OPTIONS: Array<[ImageSettings['awb'], string]> = [
  ['auto', 'Auto'],
  ['daylight', 'Tageslicht'],
  ['cloudy', 'Bewölkt'],
  ['tungsten', 'Glühbirne'],
  ['fluorescent', 'Leuchtstoffröhre'],
  ['indoor', 'Innen']
];

/** Dioptres → readable distance. */
const focusText = (dioptres: number) => {
  if (dioptres === 0) return '0.0 (∞)';
  const cm = 100 / dioptres;
  return `${dioptres.toFixed(1)} (≈ ${cm >= 100 ? `${(cm / 100).toFixed(1)} m` : `${Math.round(cm)} cm`})`;
};

type NumericKey = Exclude<keyof ImageSettings, 'awb'>;

interface SliderDef {
  key: NumericKey;
  label: string;
  min: number;
  max: number;
  step: number;
  hint: string;
  /** Can be automatic (null); start value when switched to a fixed value. */
  manualStart?: number;
  format?: (v: number) => string;
}

const FOCUS: SliderDef = {
  key: 'lensPosition', label: '📷 Fokus', min: 0, max: 10, step: 0.1, manualStart: 3, format: focusText,
  hint: '0 = unendlich … 3 = 33 cm … 10 = 10 cm'
};
const EV: SliderDef = { key: 'ev', label: '☀️ Belichtung (EV)', min: -2, max: 2, step: 0.1, hint: '−2 = dunkel … +2 = hell' };
const REST: SliderDef[] = [
  { key: 'brightness', label: '🔆 Helligkeit', min: -1, max: 1, step: 0.1, hint: '−1 = dunkel … +1 = hell' },
  { key: 'contrast', label: '🎨 Kontrast', min: 0.5, max: 2, step: 0.1, hint: '0.5 = flach … 1 = normal … 2 = knackig' },
  { key: 'saturation', label: '🌈 Sättigung', min: 0, max: 2, step: 0.1, hint: '0 = Graustufen … 1 = normal … 2 = kräftig' },
  { key: 'sharpness', label: '✨ Schärfe', min: 0, max: 2, step: 0.1, hint: '0 = keine … 1 = normal … 2 = extra' },
  { key: 'gain', label: '📈 Gain (ISO)', min: 1, max: 8, step: 0.5, manualStart: 1, hint: '1 = rauscharm … 8 = max, nur bei wenig Licht' }
];

const rowClass = 'grid grid-cols-[1fr_auto] sm:grid-cols-[10.5rem_minmax(7rem,1fr)_7.5rem] items-center gap-x-3 gap-y-1';

const SliderRow: React.FC<{ def: SliderDef; value: number | null; onChange: (v: number | null) => void }> = ({ def, value, onChange }) => {
  const id = `image-${def.key}`;
  const shown = value ?? def.manualStart ?? def.min;
  return (
    <div className={rowClass}>
      <label htmlFor={id} className="text-sm text-muted">
        {def.label}
      </label>
      <input
        id={id}
        type="range"
        min={def.min}
        max={def.max}
        step={def.step}
        value={shown}
        disabled={value === null}
        onChange={e => onChange(Number(e.target.value))}
        className="w-full order-last col-span-2 sm:order-none sm:col-span-1 disabled:opacity-40"
      />
      <span className="text-sm tabular-nums">{value === null ? 'Auto' : def.format ? def.format(value) : value.toFixed(1)}</span>
      <div className="order-last col-span-2 sm:col-span-2 sm:col-start-2 flex flex-wrap gap-x-4 text-xs text-muted">
        {def.manualStart !== undefined && (
          <label className="flex items-center gap-1.5 cursor-pointer">
            <input type="checkbox" checked={value === null} onChange={e => onChange(e.target.checked ? null : shown)} /> Automatisch
          </label>
        )}
        <span>{def.hint}</span>
      </div>
    </div>
  );
};

/** Focus, exposure and colour of one car. Changes are stored right away and apply to its next photo/video. */
export const ImageSettingsPanel: React.FC<{ camera: Camera }> = ({ camera }) => {
  const [open, setOpen] = useState(false);
  // Unsaved changes; without them the stored values are shown (they may change in another browser).
  const [draft, setDraft] = useState<ImageSettings | null>(null);
  const pending = useRef<ImageSettings | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const value = draft ?? camera.image;

  const save = useCallback(async () => {
    clearTimeout(timer.current);
    const image = pending.current;
    if (!image) return;
    pending.current = null;
    try {
      const saved = (await api.updateImageSettings(camera.id, image)).data.camera;
      const { cameras, setCameras } = useCameraStore.getState();
      setCameras(cameras.map(c => (c.id === saved.id ? saved : c)));
    } catch (err) {
      toast.error(`Bildeinstellungen nicht gespeichert: ${errorMessage(err)}`);
    }
    // Keep a newer change made in the meantime.
    setDraft(current => (current === image ? null : current));
  }, [camera.id]);

  // Another car or tab was selected: do not lose the last change.
  useEffect(() => () => void save(), [save]);

  const change = (next: ImageSettings) => {
    setDraft(next);
    pending.current = next;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => void save(), SAVE_DELAY_MS);
  };

  const slider = (def: SliderDef) => (
    <SliderRow key={def.key} def={def} value={value[def.key]} onChange={v => change({ ...value, [def.key]: v })} />
  );
  const isNeutral = (Object.keys(neutral) as Array<keyof ImageSettings>).every(k => value[k] === neutral[k]);

  return (
    <div className="border border-line rounded-lg mt-4">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="w-full flex items-center gap-2 px-3 py-2 text-sm text-muted hover:text-fg"
      >
        {open ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
        Bildeinstellungen (Fokus, Belichtung, Farbe)
        {!isNeutral && <span className="text-accent text-xs">angepasst</span>}
      </button>
      {open && (
        <div className="px-3 pb-3 space-y-3">
          {slider(FOCUS)}
          {slider(EV)}
          <div className={rowClass}>
            <label htmlFor="image-awb" className="text-sm text-muted">
              💡 Weißabgleich (AWB)
            </label>
            <select id="image-awb" value={value.awb} onChange={e => change({ ...value, awb: e.target.value as ImageSettings['awb'] })} className="input">
              {AWB_OPTIONS.map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
          </div>
          {REST.map(slider)}
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button type="button" onClick={() => change(neutral)} disabled={isNeutral} className="btn-neutral btn-sm">
              <RotateCcw className="w-3 h-3" /> Zurücksetzen
            </button>
            <p className="text-xs text-muted flex-1 min-w-[14rem]">
              Wird für diesen Wagen sofort gespeichert und gilt ab der nächsten Aufnahme für Fotos und Videos. Ein fester Fokus ersetzt den
              Autofokus und wirkt nur bei Kameras mit verstellbarer Linse (Camera Module 3).
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
