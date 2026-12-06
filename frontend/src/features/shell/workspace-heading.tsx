'use client';

import { useEffect, useState, type ReactNode } from 'react';

export function WorkspaceHeading({ eyebrow, title, description, children }: {
  eyebrow: string; title: string; description: string; children?: ReactNode;
}) {
  return <header className="workspace-heading">
    <div><p className="eyebrow">{eyebrow}</p><h1>{title}</h1><p>{description}</p></div>
    {children && <div className="workspace-heading-actions">{children}</div>}
  </header>;
}

export function SettingsNav({ items }: { items: { href: string; label: string }[] }) {
  const [active, setActive] = useState(items[0]?.href);
  const signature = items.map(item => item.href).join('\n');
  useEffect(() => {
    const hrefs = signature.split('\n').filter(Boolean);
    const followHash = () => setActive(hrefs.includes(window.location.hash) ? window.location.hash : hrefs[0]);
    followHash();
    window.addEventListener('hashchange', followHash);
    const observer = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver(entries => {
      const section = entries.filter(entry => entry.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
      if (section) setActive(`#${section.target.id}`);
    }, { rootMargin: '-10% 0px -65% 0px', threshold: 0 });
    for (const href of hrefs) {
      const section = href.startsWith('#') ? document.getElementById(href.slice(1)) : null;
      if (section) observer?.observe(section);
    }
    return () => { window.removeEventListener('hashchange', followHash); observer?.disconnect(); };
  }, [signature]);
  return <nav className="settings-index" aria-label="Seções das configurações">
    <p className="eyebrow">NESTA PÁGINA</p>
    {items.map((item, index) => <a key={item.href} href={item.href} aria-current={active === item.href ? 'location' : undefined} onClick={() => setActive(item.href)}><span aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>{item.label}</a>)}
  </nav>;
}
