import type { SheetActionRoll } from '@rpg/contracts/http/sheets';
import { diceFaces } from '@rpg/contracts/sheet-expressions';
import { DieIcon } from '../shell/die-icon';

type Dice = Pick<SheetActionRoll, 'quantity' | 'faces' | 'modifier' | 'keep'>;

export function SheetDiceEditor({ roll, onChange, attribute }: {
  roll: Dice;
  onChange: (change: Partial<Dice>) => void;
  attribute?: string | undefined;
}) {
  const { quantity, faces, modifier, keep } = roll;
  const count = keep?.count ?? quantity;
  const valid = Number.isInteger(quantity) && quantity >= 1 && quantity <= 20
    && Number.isInteger(count) && count >= 1 && count <= quantity
    && Number.isInteger(modifier) && Math.abs(modifier) <= 100;
  const bonus = modifier ? (modifier > 0 ? ' + ' : ' − ') + Math.abs(modifier) : '';
  return <>
    <div role="group" aria-label="Tipo de dado">
      <strong>Qual dado rolar?</strong>
      <div className="sheet-field-tools">
        {diceFaces.map(size => <button key={size} type="button" aria-pressed={faces === size}
          onClick={() => onChange({ faces: size })}><DieIcon faces={size} />d{size}</button>)}
      </div>
    </div>
    <div className="sheet-rule-options">
      <label>Quantidade de dados<input type="number" min={1} max={20} value={Number.isFinite(quantity) ? quantity : ''}
        onChange={event => onChange({ quantity: event.target.valueAsNumber })} /></label>
      <label>Modificador fixo<input type="number" min={-100} max={100} value={Number.isFinite(modifier) ? modifier : ''}
        onChange={event => onChange({ modifier: event.target.valueAsNumber })} /></label>
    </div>
    {(quantity > 1 || keep) && <div role="group" aria-label="Dados que entram no total">
      <strong>Quais somar?</strong>
      <div className="sheet-field-tools">
        <button type="button" aria-pressed={!keep} onClick={() => onChange({ keep: undefined })}>Todos</button>
        {(['highest', 'lowest'] as const).map(mode => <button key={mode} type="button"
          aria-pressed={keep?.mode === mode} onClick={() => onChange({ keep: { mode, count: keep?.count ?? 1 } })}>
          {mode === 'highest' ? 'Maiores' : 'Menores'}
        </button>)}
      </div>
      {keep && <label>Quantidade de dados mantidos<input type="number" min={1} max={quantity || 20}
        value={Number.isFinite(count) ? count : ''}
        onChange={event => onChange({ keep: { ...keep, count: event.target.valueAsNumber } })} /></label>}
    </div>}
    {valid ? <p aria-live="polite">
      <strong>{quantity}d{faces}{bonus}{attribute && ' + ' + attribute}</strong>
      {keep && <> · {count === 1 ? 'só o ' : 'somar os ' + count + ' '}
        {keep.mode === 'highest' ? (count === 1 ? 'maior' : 'maiores') : (count === 1 ? 'menor' : 'menores')}</>}
      <br />De {count + modifier} a {count * faces + modifier} antes de outros ajustes.
    </p> : <p role="alert">{count > quantity ? 'Mantenha no máximo a quantidade de dados rolados.'
      : 'Use de 1 a 20 dados, pelo menos um resultado e um modificador de −100 a 100. Use números inteiros.'}</p>}
  </>;
}
