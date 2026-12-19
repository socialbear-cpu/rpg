import { RpgApp } from './rpg-app';

export default function HomePage() {
  return (
    <RpgApp>
      <svg className="auth-bridge" viewBox="0 0 1440 400" preserveAspectRatio="none" aria-hidden="true"><image href="/images/bifrost-bridge.svg" width="1440" height="400" /></svg>
      <header className="auth-access-header">
        <a className="auth-brand" href="/" aria-label="Bifrost RPG início">
          <svg className="auth-brand-mark" viewBox="0 0 40 40" fill="none" aria-hidden="true"><path d="m5 24 15-15 15 15M5 32l15-15 15 15" stroke="currentColor" strokeWidth="1.5" /></svg>
          <span><span className="auth-brand-name">ᛒᛁᚠᚱᛟᛊᛏ</span> <em>RPG</em></span>
        </a>
        <h1>RPG de mesa, do seu jeito.</h1>
        <div className="auth-tabletop-mark" aria-hidden="true">
          <span />
          <svg viewBox="0 0 48 50" fill="none">
            <path d="m24 3 20 11v22L24 47 4 36V14Z" stroke="currentColor" />
            <path d="m24 12 14 23H10Zm0-9v9M4 14l20-2 20 2M4 36l6-1 14 12 14-12 6 1" stroke="currentColor" opacity=".65" />
            <text x="24" y="30" fill="currentColor" textAnchor="middle">20</text>
          </svg>
          <span />
        </div>
      </header>
    </RpgApp>
  );
}
