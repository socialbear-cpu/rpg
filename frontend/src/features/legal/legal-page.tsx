import Link from 'next/link';
import type { ReactNode } from 'react';
import { BifrostBrand } from '../shell/bifrost-brand';
import '../shell/app-header.css';
import './legal.css';

export function LegalPage({ title, children }: { title: string; children: ReactNode }) {
  return <main className="legal-page">
    <header className="legal-header"><Link className="app-header-brand" href="/" aria-label="Bifrost RPG início"><BifrostBrand /></Link><Link href="/dashboard">Meus sistemas</Link></header>
    <article><p className="legal-eyebrow">BIFROST RPG · ATUALIZADO EM 28/11/2026</p><h1>{title}</h1>
      <p className="legal-review">Versão inicial em revisão jurídica. As informações abaixo descrevem o funcionamento atual; os pontos ainda não definidos estão indicados no documento.</p>
      {children}
      <section><h2>Responsável e contato</h2><p>Abel Borges Alexandre. Para suporte e solicitações sobre dados pessoais, escreva para <a href="mailto:opscentral18@gmail.com">opscentral18@gmail.com</a>. Descreva a solicitação sem enviar sua senha ou tokens de acesso.</p></section>
    </article>
    <div className="legal-return"><Link href="/">Voltar ao acesso</Link></div>
  </main>;
}
