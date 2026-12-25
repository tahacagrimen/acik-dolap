import { cev } from '@acik-dolap/dil';
import { Component, type ReactNode } from 'react';
import { download } from '../files.ts';
import { rawOf } from '../library.ts';
import { readRoute } from '../route.ts';
/** Beklenmeyen bir hatada boş sayfa yerine çıkış yolu gösterir. Proje tarayıcıda kayıtlı olduğundan kaybolmaz. */
export class Boundary extends Component<{ children: ReactNode }, { error?: Error }> {
  override state: { error?: Error } = {};
  static getDerivedStateFromError(error: Error) { return { error }; }
  override render() {
    if (!this.state.error) return this.props.children; const at = readRoute(location.hash), raw = at.kind === 'proje' ? rawOf(at.id) : null;
    return <main className="cokme"><h1>{cev('Sayfa beklenmedik biçimde durdu')}</h1><p>{cev('Tasarımın bu tarayıcıda kayıtlı. Sayfayı yenileyince kaldığın yerden devam eder. Yine durursa projenin yedeğini indir ve öbür projelerine dön.')}</p><div className="ekle"><button className="birincil" onClick={() => location.reload()}>{cev('Yenile')}</button>{raw && <button onClick={() => download('acik-dolap-proje.json', raw, 'application/json')}>{cev('Projeyi dosyaya kaydet')}</button>}<a className="dugme" href="../projeler/">{cev('Projelerime dön')}</a></div><p className="not">{this.state.error.message}</p></main>;
  }
}
