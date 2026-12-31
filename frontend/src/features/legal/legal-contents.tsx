'use client';

import { useEffect, useRef, type ReactNode } from 'react';

export function LegalContents({ children }: { children: ReactNode }) {
  const contents = useRef<HTMLElement>(null);
  useEffect(() => {
    function restoreFocus(event: HashChangeEvent) {
      if (location.hash) return;
      const previous = new URL(event.oldURL);
      if (previous.pathname !== location.pathname || !previous.hash) return;
      const links = contents.current?.querySelectorAll('a');
      links?.forEach(link => {
        if (link.hash === previous.hash) link.focus();
      });
    }
    window.addEventListener('hashchange', restoreFocus);
    return () => window.removeEventListener('hashchange', restoreFocus);
  }, []);

  return <nav ref={contents} className="legal-contents" aria-label="Sumário do documento">
    <h2>Neste documento</h2>
    <ol>{children}</ol>
  </nav>;
}
