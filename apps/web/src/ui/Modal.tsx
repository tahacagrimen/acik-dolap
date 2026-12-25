import { cev } from '@acik-dolap/dil';
import { useEffect, useRef, type ReactNode } from 'react';

export function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const box = useRef<HTMLDialogElement>(null); useEffect(() => { box.current?.showModal(); }, []);
  return <dialog ref={box} className={`pencere ${wide ? 'gen' : ''}`} aria-label={title} onClose={onClose} onClick={(e) => { if (e.target === box.current) box.current.close(); }}><div><header><h2>{title}</h2><button className="yalin" onClick={() => box.current?.close()}>{cev('Kapat')}</button></header>{children}</div></dialog>;
}
export const PlanView = ({ svg, className = '' }: { svg: string; className?: string }) => <div className={`plan ${className}`} dangerouslySetInnerHTML={{ __html: svg }} />;
