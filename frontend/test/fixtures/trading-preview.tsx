import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { TradingCard } from '../../src/features/trading/trading-card';
import { calls, setAcceptanceConflict, systems } from './trading-preview-api';
import '../../src/features/trading/trading.css';

function Preview() {
  const [log, setLog] = useState('[]');
  const [empty, setEmpty] = useState(false);
  useEffect(() => {
    const update = () => setLog(JSON.stringify(calls, null, 2));
    window.addEventListener('fixture:calls', update);
    return () => window.removeEventListener('fixture:calls', update);
  }, []);
  return <>
    <header><h1>Regressão das negociações · dados sintéticos</h1>
      <label><input type="checkbox" onChange={event => setAcceptanceConflict(event.target.checked)} />Simular conflito na aceitação</label>
      <label><input type="checkbox" checked={empty} onChange={event => setEmpty(event.target.checked)} />Sem sistemas disponíveis</label>
    </header>
    <TradingCard systems={empty ? [] : systems} />
    <details open><summary>Chamadas da API simulada</summary><pre role="log">{log}</pre></details>
  </>;
}
createRoot(document.getElementById('root')!).render(<Preview />);
