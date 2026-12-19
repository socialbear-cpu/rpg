import type { StorefrontOrder } from '@rpg/contracts/http/storefronts';

export const displayStorefrontMoney = (amount: string) => amount.replace('.', ',');

export function StorefrontHistory({ orders, page, more, loading, onPage }: {
  orders: StorefrontOrder[]; page: number; more: boolean; loading: boolean; onPage: (page: number) => void;
}) {
  return <section className="admin-form" aria-label="Histórico das lojas">
    <h3>Histórico das lojas</h3>
    {!orders.length && <p>Nenhuma compra nesta página.</p>}
    <ul className="admin-list">{orders.map(order => <li key={order.id}>
      <div>
        <strong>{order.quantity} × {order.offer_name}</strong>
        <p>{order.store_name} · {order.character_name} · {displayStorefrontMoney(order.amount)} {order.currency_name}</p>
        {order.service_description && <p>{order.service_description}</p>}
        <time dateTime={order.purchased_at}>{new Date(order.purchased_at).toLocaleString('pt-BR')}</time>
      </div>
    </li>)}</ul>
    {(page > 1 || more) && <nav className="admin-pagination" aria-label="Páginas do histórico">
      <button type="button" disabled={loading || page === 1} onClick={() => onPage(page - 1)}>Anterior</button>
      <span>Página {page}</span>
      <button type="button" disabled={loading || !more} onClick={() => onPage(page + 1)}>Próxima</button>
    </nav>}
  </section>;
}
