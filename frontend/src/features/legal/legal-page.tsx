import Link from 'next/link';
import type { ReactNode } from 'react';
import { BifrostBrand } from '../shell/bifrost-brand';
import { LegalLinks } from './legal-links';
import '../shell/app-header.css';
import './legal.css';

export function LegalPage({ title, sections, children }: { title: string; sections: { id: string; label: string }[]; children: ReactNode }) {
  return <main className="legal-page">
    <header className="legal-header"><Link className="app-header-brand" href="/" aria-label="Bifrost RPG início"><BifrostBrand /></Link><Link href="/dashboard">Meus sistemas</Link></header>
    <article><p className="legal-eyebrow">BIFROST RPG · Versão editorial 1.1 · Apresentação atualizada em <time dateTime="2026-12-05">05/12/2026</time></p><h1>{title}</h1>
      <p className="legal-review">Versão inicial em revisão jurídica. As informações abaixo descrevem o funcionamento atual; os pontos ainda não definidos estão indicados no documento.</p>
      <nav className="legal-documents" aria-label="Documentos institucionais"><LegalLinks /></nav>
      <nav className="legal-contents" aria-label="Sumário do documento"><h2>Neste documento</h2><ol>{[...sections, { id: 'contato', label: 'Responsável e contato' }].map(section => <li key={section.id}><a href={`#${section.id}`}>{section.label}</a></li>)}</ol></nav>
      {children}
      <section id="contato" tabIndex={-1} aria-labelledby="contato-heading"><h2 id="contato-heading">Responsável e contato</h2><p>Abel Borges Alexandre. Para suporte e solicitações sobre dados pessoais, escreva para <a href="mailto:opscentral18@gmail.com">opscentral18@gmail.com</a>. Descreva a solicitação sem enviar sua senha ou tokens de acesso.</p></section>
    </article>
    <div className="legal-return"><Link href="/">Voltar ao acesso</Link></div>
  </main>;
}
