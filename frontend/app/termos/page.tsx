import type { Metadata } from 'next';
import Link from 'next/link';
import { LegalPage } from '../../src/features/legal/legal-page';

export const metadata: Metadata = { title: 'Condições de uso · Bifrost RPG', description: 'Funcionamento do Bifrost RPG, permissões dos sistemas e contato de suporte.' };

export default function TermsPage() {
  return <LegalPage title="Condições de uso" sections={[{ id: 'termos-1', label: 'O que a plataforma oferece' }, { id: 'termos-2', label: 'Conta e acesso' }, { id: 'termos-3', label: 'Conteúdo e interação' }, { id: 'termos-4', label: 'Configurações da conta' }, { id: 'termos-5', label: 'Privacidade' }, { id: 'termos-6', label: 'Revisão das condições' }]}>
    <section id="termos-1" tabIndex={-1} aria-labelledby="termos-1-heading"><h2 id="termos-1-heading">O que a plataforma oferece</h2><p>O Bifrost reúne sistemas de RPG, fichas de personagens, salas, mensagens e recursos de organização de grupos. Os recursos disponíveis dependem do sistema e das configurações definidas por quem o administra.</p></section>
    <section id="termos-2" tabIndex={-1} aria-labelledby="termos-2-heading"><h2 id="termos-2-heading">Conta e acesso</h2><p>Cadastro e acesso usam autenticação por e-mail e senha. Algumas operações exigem confirmação por e-mail. As ações disponíveis para cada conta dependem das permissões existentes na plataforma e no sistema de RPG; criar uma conta não concede acesso administrativo.</p></section>
    <section id="termos-3" tabIndex={-1} aria-labelledby="termos-3-heading"><h2 id="termos-3-heading">Conteúdo e interação</h2><p>Perfis, sistemas, personagens e mensagens podem conter informações fornecidas pelos próprios participantes. A presença de um conteúdo na plataforma não representa sua verificação pelo responsável. Evite incluir senhas, tokens ou dados pessoais desnecessários nos espaços compartilhados. Para relatar um problema de conteúdo ou acesso, use o contato abaixo.</p></section>
    <section id="termos-4" tabIndex={-1} aria-labelledby="termos-4-heading"><h2 id="termos-4-heading">Configurações da conta</h2><p>As configurações incluem atualização de dados, ações de desativação, reativação e exclusão da conta, além dos fluxos de transferência de sistemas disponíveis para quem tem permissão. Leia a confirmação apresentada em cada operação antes de prosseguir.</p></section>
    <section id="termos-5" tabIndex={-1} aria-labelledby="termos-5-heading"><h2 id="termos-5-heading">Privacidade</h2><p>Consulte as informações sobre dados e serviços externos na página de <Link href="/privacidade">privacidade</Link>.</p></section>
    <section id="termos-6" tabIndex={-1} aria-labelledby="termos-6-heading"><h2 id="termos-6-heading">Revisão das condições</h2><p>Esta versão apresenta informações sobre o funcionamento atual. Ainda precisam de definição pelo responsável e validação jurídica as regras contratuais sobre conteúdo e direitos autorais, moderação, critérios etários, responsabilidades, disponibilidade e resolução de conflitos.</p></section>
  </LegalPage>;
}
