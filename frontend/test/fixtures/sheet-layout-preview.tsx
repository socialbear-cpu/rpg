import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import type { CharacterSheetDefinition } from '../../src/api';
import { CharacterSheetBuilder } from '../../src/features/system-creation/character-sheet-builder';
import { CharacterSheetStepRenderer } from '../../src/features/character-sheet/character-sheet-step-renderer';
import { CharacterRecord } from '../../src/features/characters/character-record';
import '../../src/features/characters/characters.css';
import '../../src/features/characters/character-creation.css';

declare const __SHEET_WITHOUT_EDITOR_CSS__: boolean;

const initial: CharacterSheetDefinition = { version: 1, steps: [{ key: 'step', label: 'Ficha sintética', position: 0, components: [
  { key: 'art', label: 'Retrato', type: 'visual_composition', composition_key: 'front', position: 0, width: 'full', required: false, show_on_card: false },
  { key: 'choice', label: 'Escolha visual', type: 'single_select', presentation: 'canvas', composition_key: 'front', position: 1, width: 'full', required: false, show_on_card: false,
    options: [{ label: 'Esquerda', value: 'left', x: 5, y: 55, width: 25, height: 35 }, { label: 'Direita', value: 'right', x: 70, y: 55, width: 25, height: 35 }] },
], elements: [
  { key: 'title', composition_key: 'front', type: 'text', text: 'Título sobreposto', x: 10, y: 10, width: 40, height: 25, rotation: 0 },
  { key: 'overlay', composition_key: 'front', type: 'text', text: 'Sobreposição intencional', x: 30, y: 20, width: 40, height: 25, rotation: 15 },
] }] };

function Preview() {
  const [definition, setDefinition] = useState(initial);
  const [width, setWidth] = useState(320);
  const [mode, setMode] = useState(__SHEET_WITHOUT_EDITOR_CSS__ ? 'entry' : 'editor');
  const [values, setValues] = useState<Record<string, unknown>>({ choice: 'right' });
  const [result, setResult] = useState('');
  async function checkGeometry() {
    setResult('Verificando…');
    const failures: string[] = [];
    let checks = 0;
    const views = __SHEET_WITHOUT_EDITOR_CSS__ ? ['preview', 'entry', 'record'] : ['editor', 'preview', 'entry', 'record'];
    for (const size of [280, 320, 600, 960]) for (const view of views) {
      flushSync(() => { setWidth(size); setMode(view); });
      await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
      const fixture = document.getElementById('fixture')!.getBoundingClientRect();
      const stages = document.querySelectorAll<HTMLElement>('.sheet-visual-canvas,.character-sheet-visual-stage,.character-record-sheet-art');
      if (!stages.length) failures.push(`${view}/${size}: canvas ausente`);
      stages.forEach(stage => {
        const rect = stage.getBoundingClientRect();
        checks++;
        if (Math.abs(rect.width / rect.height - 16 / 9) > 0.02) failures.push(`${view}/${size}: proporção ${rect.width / rect.height}`);
        if (rect.left < fixture.left - 1 || rect.right > fixture.right + 1) failures.push(`${view}/${size}: canvas fora do contêiner`);
        const title = stage.querySelector<HTMLElement>('.sheet-visual-item,.character-sheet-visual-element,.character-record-sheet-art-element');
        if (!title || title.style.left !== '10%' || title.style.top !== '10%' || title.style.width !== '40%' || title.style.height !== '25%') failures.push(`${view}/${size}: coordenadas alteradas`);
        if (title && (getComputedStyle(title).position !== 'absolute' || title.offsetParent !== stage || Math.abs(title.offsetLeft / stage.clientWidth - 0.1) > 0.01)) failures.push(`${view}/${size}: posicionamento fora do canvas`);
        const overlay = stage.querySelectorAll<HTMLElement>('.sheet-visual-item,.character-sheet-visual-element,.character-record-sheet-art-element')[1];
        if (!overlay || overlay.style.transform !== 'rotate(15deg)' || overlay.style.left !== '30%') failures.push(`${view}/${size}: sobreposição intencional alterada`);
      });
    }
    setWidth(width); setMode(mode);
    setResult(failures.length ? failures.join('\n') : `${checks} verificações geométricas passaram em 4 larguras e ${views.length} visualizações${__SHEET_WITHOUT_EDITOR_CSS__ ? ' sem CSS do editor' : ''}.`);
  }
  return <>
    <nav><label>Largura <select value={width} onChange={event => setWidth(Number(event.target.value))}>{[280, 320, 600, 960].map(size => <option key={size}>{size}</option>)}</select></label>
      <label>Visualização <select value={mode} onChange={event => setMode(event.target.value)}>{!__SHEET_WITHOUT_EDITOR_CSS__ && <option value="editor">Editor</option>}<option value="preview">Prévia</option><option value="entry">Criação</option><option value="record">Ficha final</option></select></label>
      <button type="button" onClick={() => void checkGeometry()}>Verificar geometria</button></nav>
    <pre role="status" style={{ whiteSpace: 'pre-wrap' }}>{result}</pre>
    <div id="fixture" style={{ width, maxWidth: '100%', marginInline: 'auto' }}>
      {mode === 'editor' ? <div className="system-creation-page"><CharacterSheetBuilder definition={definition} onChange={setDefinition} /></div>
        : mode === 'record' ? <CharacterRecord character={{ id: 'fixture', game_system_id: 'fixture', character_name: 'Personagem sintético', status: 'active', attributes: values }} definition={definition} experience={null} inventory={null} activeTab="sheet" onTabChange={() => {}} loading={false} sheetError={null} inventoryError={null} onRefresh={() => {}} onClose={() => {}} />
          : <div className={mode === 'entry' ? 'character-creation-page' : 'visual-sheet-preview'}><CharacterSheetStepRenderer step={definition.steps[0]!} values={values} onValueChange={(key, value) => setValues(previous => ({ ...previous, [key]: value }))} mode={mode === 'entry' ? 'entry' : 'preview'} /></div>}
    </div>
  </>;
}

createRoot(document.getElementById('root')!).render(<Preview />);
