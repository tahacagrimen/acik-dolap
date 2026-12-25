import { roomForm, type RoomForm } from '@acik-dolap/planner';
/** 24 birimlik ızgarada çizgi simgeler */
const D = {
  oda: 'M4 20V4h16v9M20 17v3h-6M4 20h6M10 20a4 4 0 0 1 4-4v4',
  dolap: 'M4 4h16v13H4zM12 4v13M9.5 9.5v2M14.5 9.5v2M6 17v3M18 17v3',
  cihaz: 'M5 4h14v16H5zM5 8.5h14M8 6.3h.01M11 6.3h.01M8.5 12h7v5h-7z',
  stil: 'M4 5h9v5H4zM13 7.5h5V13h-6.5v2M10 15h3v5h-3z',
  geri: 'M9 5 4 10l5 5M4 10h10a6 6 0 0 1 0 12h-3', yinele: 'm15 5 5 5-5 5M20 10H10a6 6 0 0 0 0 12h3',
  sil: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13M10.5 11v5M13.5 11v5', kopya: 'M9 9h11v11H9zM5 15H4V4h11v1',
  dondur: 'M19 12a7 7 0 1 1-2-5M19 3v5h-5', yon: 'M12 3v18M8.5 7 4 12l4.5 5zM15.5 7l4.5 5-4.5 5z', ayar: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4.5v5M9 14.5v5',
  coklu: 'M4 4h10v10H4zM10 18v2h10V10h-2M6.5 9l2 2 3.5-4', led: 'M4 5h16v4H4zM7 13l-1.5 5M12 13v6M17 13l1.5 5', bol: 'M3 12h6M15 12h6M12 5v14', kapi: 'M6 21V3h12v18M3 21h18M14.5 12h.01', pencere: 'M4 4h16v16H4zM12 4v16M4 12h16', pah: 'M4 20V10l6-6h10', ice: 'M4 4v16M20 12H9M13 8l-4 4 4 4', disa: 'M4 4v16M9 12h11M16 8l4 4-4 4',
  goz: 'M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12zM12 9.3a2.7 2.7 0 1 0 0 5.4 2.7 2.7 0 0 0 0-5.4z', ic: 'M4 4h16v16H4zM4 11h16M9 15.5h6', ust: 'M3 4h18v6H3zM12 4v6M5 15h14M5 19h14', gunes: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4', ay: 'M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z',
  ara: 'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM15.5 15.5 20 20', dosya: 'M6 3h8l4 4v14H6zM14 3v4h4', indir: 'M12 4v11M8 11l4 4 4-4M5 19h14', liste: 'M4 6h16M4 12h16M4 18h10', nokta3: 'M5 12h.01M12 12h.01M19 12h.01', don: 'M5 12a7 7 0 1 1 2 5M5 21v-5h5',
  arti: 'M12 5v14M5 12h14', eksi: 'M5 12h14', sigdir: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5', kapat: 'm6 6 12 12M18 6 6 18', kalem: 'M4 20l1-4L16 5l3 3L8 19zM13.5 7.5l3 3', kolon: 'M8 4h8v16H8zM5 4h14M5 20h14', paylas: 'M12 15V4M8 8l4-4 4 4M5 13v7h14v-7', asagi: 'm6 9 6 6 6-6', sihir: 'M5 19 15 9M17 4v4M15 6h4M19 12v3M17.5 13.5h3M9 4v3M7.5 5.5h3',
} as const;
export type IconName = keyof typeof D;
export const Icon = ({ n }: { n: IconName }) => <svg className="ikon" viewBox="0 0 24 24" aria-hidden="true"><path d={D[n]} /></svg>;
export function Tool({ n, label, on, onClick, text, danger, disabled }: { n: IconName; label: string; on?: boolean; onClick: () => void; text?: string; danger?: boolean; disabled?: boolean }) {
  return <button type="button" className={`arac ${danger ? 'tehlike' : ''}`} data-n={n} aria-label={label} title={label} {...(on === undefined ? {} : { 'aria-pressed': on })} disabled={disabled} onClick={onClick}><Icon n={n} />{text && <span>{text}</span>}</button>;
}
export const FormIcon = ({ f }: { f: RoomForm }) => { const p = roomForm(f, 4600, 3800); return <svg className="bicim" viewBox="-300 -300 5200 4400" aria-hidden="true"><path d={`M${p.map(([x, y]) => `${x} ${3800 - y}`).join('L')}Z`} /></svg>; };
export const Mark = () => <svg viewBox="0 0 32 32" aria-hidden="true"><path d="M8 5v21h18" fill="none" stroke="currentColor" strokeWidth="5" /><path d="M14 20 23 9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" /></svg>;
