import { Component, type ReactNode } from 'react';
/** Beklenmeyen bir hatada boş sayfa yerine çıkış yolu gösterir. Proje tarayıcıda kayıtlı olduğundan kaybolmaz. */
export class Boundary extends Component<{ children: ReactNode }, { error?: Error }> {
  override state: { error?: Error } = {};
  static getDerivedStateFromError(error: Error) { return { error }; }
  override render() {
    if (!this.state.error) return this.props.children;
    return <main className="cokme"><h1>Sayfa beklenmedik biçimde durdu</h1><p>Tasarımın bu tarayıcıda kayıtlı. Sayfayı yenileyince kaldığın yerden devam eder.</p><button className="birincil" onClick={() => location.reload()}>Yenile</button><p className="not">{this.state.error.message}</p></main>;
  }
}
