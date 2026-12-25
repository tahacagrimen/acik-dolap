import { cev, ondalik } from '@acik-dolap/dil';
import { useEffect, useId, useState, type ReactNode } from 'react';

/** Yazarken değil, onaylanınca (Enter ya da alandan çıkış) uygulanır. Sınır dışı değer en yakın sınıra çekilir. */
export function Num({ label, value, onChange, min = 0, max = 99999, step = 10, unit = 'mm', digits = 0 }: { label: string; value: number; onChange: (v: number) => void; min?: number; max?: number; step?: number; unit?: string; digits?: number }) {
  const show = (v: number) => (Math.round(v * 10 ** digits) / 10 ** digits).toString().replace('.', ondalik), [t, setT] = useState(show(value)), id = useId();
  useEffect(() => setT(show(value)), [value]);
  const put = (v: number) => { const c = Math.max(min, Math.min(max, Math.round(v * 10 ** digits) / 10 ** digits)); setT(show(c)); if (c !== value) onChange(c); }, done = () => { const v = Number(t.replace(',', '.')); if (t.trim() && Number.isFinite(v)) put(v); else setT(show(value)); };
  return <div className="alan"><label htmlFor={id}>{label}</label><span className="kutu"><input id={id} inputMode="decimal" value={t} onChange={(e) => setT(e.target.value)} onFocus={(e) => e.target.select()} onBlur={done} onKeyDown={(e) => { if (e.key === 'Enter') done(); if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); put(value + (e.key === 'ArrowUp' ? step : -step)); } if (e.key === 'Escape') setT(show(value)); }} /><i>{unit}</i></span></div>;
}
export function Pick<T extends string | number>({ label, value, options, onChange }: { label: string; value: T; options: readonly (readonly [T, string])[]; onChange: (v: T) => void }) {
  const id = useId();
  return <div className="alan"><label htmlFor={id}>{label}</label><select id={id} value={value} onChange={(e) => onChange(options.find(([v]) => String(v) === e.target.value)![0])}>{options.map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select></div>;
}
export function Segment<T extends string | number | boolean>({ label, value, options, onChange }: { label: string; value: T; options: readonly (readonly [T, ReactNode])[]; onChange: (v: T) => void }) {
  return <fieldset className="parcali" {...(label ? {} : { 'aria-label': cev('Seçim') })}>{label && <legend>{label}</legend>}<div>{options.map(([v, n]) => <button key={String(v)} type="button" aria-pressed={v === value} onClick={() => onChange(v)}>{n}</button>)}</div></fieldset>;
}
export function Stepper({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (v: number) => void }) {
  return <div className="alan"><span className="ad">{label}</span><span className="sayac"><button type="button" aria-label={cev('{label}: azalt', { label })} disabled={value <= min} onClick={() => onChange(value - 1)}>−</button><output>{value}</output><button type="button" aria-label={cev('{label}: artır', { label })} disabled={value >= max} onClick={() => onChange(value + 1)}>+</button></span></div>;
}
