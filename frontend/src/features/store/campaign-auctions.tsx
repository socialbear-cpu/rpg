import { useRef, useState } from 'react';
import type { CampaignAuctions as Market } from '@rpg/contracts/http/chats';
import { jsonRequest } from '../../api/client';

export function CampaignAuctions({character,onSettlement}:{character:string;onSettlement:()=>void}) {
  const [market,setMarket]=useState<Market>();
  const [notice,setNotice]=useState('');
  const [busy,setBusy]=useState(false);
  const pending=useRef(false);
  async function update(action:'list'|'bid'|'read'|'settle'|'cancel',id?:string,price?:number) {
    if (pending.current) return;
    pending.current=true;
    setBusy(true);
    try {
      const next=await jsonRequest<Market>('/api/v1/me/characters/'+encodeURIComponent(character)+'/auctions','POST',{action,id,price});
      setMarket(next);
      setNotice(next.result==='sold'?'Venda concluída.':next.result==='void'?'Leilão encerrado sem venda.':'');
      if (next.result==='sold') onSettlement();
    } catch {
      setMarket(undefined);
      setNotice('Não foi possível atualizar o leilão. Confira as permissões, o prazo, o lance e o saldo.');
    } finally { pending.current=false;setBusy(false); }
  }
  return <details onToggle={e=>{if (e.currentTarget.open) void update('read');}}>
    <summary>Leilões entre jogadores</summary>
    <p>Uma unidade por anúncio, durante uma hora. O maior lance vence. Ao final, qualquer participante pode concluir a venda. Sem o item ou o saldo, a venda é cancelada.</p>
    <button type="button" disabled={busy} className="button secondary" onClick={()=>void update('read')}>Atualizar leilões</button>
    <p role="status">{busy?'Atualizando…':notice}</p>
    {market && <>
      {!!market.items.length && <form onSubmit={e=>{
        e.preventDefault();
        const fields=new FormData(e.currentTarget);
        void update('list',String(fields.get('item')),Number(fields.get('amount')));
      }}>
        <label>Item<select name="item">{market.items.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
        <label>Preço mínimo em {market.currency}<input name="amount" type="number" min={1} max={1000000} required/></label>
        <button className="button primary" disabled={busy}>Leiloar uma unidade</button>
      </form>}
      {!market.offers.length && <p>Nenhum leilão aberto.</p>}
      {market.offers.map(lot=><article key={lot.id}>
        <h4>{lot.name} · {lot.amount} {market.currency}</h4>
        <p>Fim em {new Date(lot.deadline).toLocaleString('pt-BR')} {lot.leading && '· Seu lance está na frente'}</p>
        {Date.parse(lot.deadline)<=Date.now() ?
          <button type="button" className="button secondary" disabled={busy} onClick={()=>void update('settle',lot.id)}>Concluir leilão</button>
          : lot.own ? !lot.has_bid && <button className="button secondary" type="button" disabled={busy} onClick={()=>void update('cancel',lot.id)}>Cancelar anúncio</button>
          : !lot.leading && <form onSubmit={e=>{e.preventDefault();void update('bid',lot.id,Number(new FormData(e.currentTarget).get('bid')));}}>
            <label>Lance em {market.currency}<input type="number" name="bid" required min={lot.amount+Number(lot.has_bid)} max={1000000}/></label>
            <button disabled={busy} className="button primary">Dar lance</button>
          </form>}
      </article>)}
    </>}
  </details>;
}
