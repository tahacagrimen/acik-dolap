import { createRoot } from 'react-dom/client';
import { dilOner } from './dil.ts';
import { offline } from './offline.ts';
import './site.ts';
import './style.css';
import './projeler.css';
import { Boundary } from './ui/Boundary.tsx';
import { Projects } from './ui/Projects.tsx';

createRoot(document.getElementById('projeler')!).render(<Boundary><Projects /></Boundary>);
dilOner(); offline();
