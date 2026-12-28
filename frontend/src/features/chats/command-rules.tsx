const numbers = [
  ['level','Nível mínimo',1000000],['cooldown','Intervalo em segundos',604800],
  ['sides','Faces do dado',1000],['difficulty','Resultado mínimo',1000],['chance','Chance de sucesso (%)',100],
  ['cost','Custo em moedas',1000000],['coins','Moedas por sucesso',1000000],
  ['spend','Quantidade consumida',1000000],['recover','Quantidade recuperada',1000000],
] as const;

export type Rules = Record<string, string | number>;

export function CommandRules({value,onChange}:{value:Rules;onChange:(rules:Rules)=>void}) {
  function update(key:string,text:string,numeric=false) {
    const next={...value};
    if (!text) delete next[key];
    else next[key]=numeric ? Number(text) : text;
    onChange(next);
  }
  return <details>
    <summary>Regras, custos e recompensas</summary>
    <p>O custo é cobrado em cada tentativa válida. Para receber recompensas, é preciso passar no dado e na chance. Em branco, a chance é de 100%.</p>
    <label>Cargo<select value={value.role ?? ''} onChange={e=>update('role',e.target.value)}>
      <option value="">Todos</option><option value="user">Jogador</option><option value="mod">Moderador</option><option value="owner">Dono</option>
    </select></label>
    {numbers.map(([key,label,max])=><label key={key}>{label}
      <input type="number" min={0} max={key==='difficulty'?Number(value.sides ?? 0):max} step={1}
        value={value[key] ?? ''} onChange={e=>update(key,e.target.value,true)}/>
    </label>)}
    {Object.entries({class:'Classe da ficha (classe ou class)',resource:'Chave do recurso consumido',restore:'Chave do recurso recuperado',mission:'Título da missão pública a aceitar',npc:'NPC visível que responde no chat',item:'Identificador (slug) do item concedido',xp:'Nome da fonte personalizada de XP',failure:'Mensagem em caso de falha'}).map(([key,label])=>
      <label key={key}>{label}<input maxLength={key==='failure'?500:80} value={value[key] ?? ''}
        required={key==='resource' ? !!value.spend : key==='restore' && !!value.recover}
        onChange={e=>update(key,e.target.value)}/></label>)}
    <label>Sequência em caso de sucesso
      <textarea maxLength={800} rows={4} value={value.sequence ?? ''} placeholder={'restaurar vida 10\nrestaurar mana 5'} onChange={e=>update('sequence',e.target.value)}/>
    </label>
    <p>Até oito ações, uma por linha. Exemplos — restaurar mana 5, curar vida 10 (usa @alvo), viajar Porto, item cristal, missao Resgate, npc Vigia. Se uma falhar, todas são desfeitas.</p>
    <p>Para fabricar, use material ferro e item espada em linhas separadas. ferramenta martelo consome um uso de uma ferramenta desequipada. evento Chuva|Sol sorteia uma das opções.</p>
    <p>revelar seguido pelo ID do chat libera leitura, entrada e escrita para a conta do jogador. Restrições individuais permanecem.</p>
    <p>Use {'{personagem}'} e {'{dado}'} nas mensagens de resultado.</p>
  </details>;
}
