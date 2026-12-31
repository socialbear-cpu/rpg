// @vitest-environment jsdom
import{act,createElement as h}from'react';import{createRoot}from'react-dom/client';import{it,expect,vi,beforeEach,afterEach}from'vitest';import{SystemModulesSettings}from'../src/features/system-management/system-modules-settings';
const flags={inventory:true,economy:true,store:true,trading:true,experience:true,daily_rewards:true,events:true,community:true};const api=vi.hoisted(()=>({read:vi.fn(),preview:vi.fn(),save:vi.fn()}));vi.mock('../src/api/system-modules',()=>({getSystemModules:api.read,previewSystemModules:api.preview,saveSystemModules:api.save}));
let host:HTMLDivElement,root:ReturnType<typeof createRoot>;beforeEach(()=>{vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT',true);vi.clearAllMocks();api.read.mockResolvedValue({modules:flags,revision:1,blocked:false,reasons:[],counts:{pending_trades:0,active_events:0}});host=document.createElement('div');document.body.append(host);root=createRoot(host);});afterEach(async()=>{await act(async()=>root.unmount());host.remove();vi.unstubAllGlobals();});const submit=()=>act(async()=>host.querySelector('form')!.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})));
it('keeps localities essential and shows dependency reasons without saving',async()=>{api.preview.mockResolvedValue({modules:{...flags,inventory:false},revision:1,blocked:true,reasons:['A Loja exige Inventário e Economia.'],counts:{pending_trades:0,active_events:0}});await act(async()=>root.render(h(SystemModulesSettings,{systemId:'s'})));expect(host.querySelector<HTMLInputElement>('[aria-label="Chat"]')!.disabled).toBe(true);await act(async()=>host.querySelector<HTMLInputElement>('[aria-label="Inventário"]')!.click());await submit();expect(host.textContent).toContain('A Loja exige Inventário e Economia.');expect(api.save).not.toHaveBeenCalled();});
it('requires preview before confirming and preserves flags on conflict',async()=>{api.preview.mockImplementation(async(_s,input)=>({modules:input.modules,revision:1,blocked:false,reasons:[],counts:{pending_trades:0,active_events:0}}));api.save.mockRejectedValue(Error('A revisão mudou'));await act(async()=>root.render(h(SystemModulesSettings,{systemId:'s'})));await act(async()=>host.querySelector<HTMLInputElement>('[aria-label="Comunidade"]')!.click());await submit();expect(api.save).not.toHaveBeenCalled();await submit();expect(api.save).toHaveBeenCalledWith('s',{modules:{...flags,community:false},expected_revision:1});expect(host.querySelector<HTMLInputElement>('[aria-label="Comunidade"]')!.checked).toBe(false);expect(host.textContent).toContain('A revisão mudou');});

it('recomputes a blocked preview after pending work is resolved elsewhere',async()=>{const blocked={modules:flags,revision:1,blocked:true,reasons:['Troca pendente'],counts:{pending_trades:1,active_events:0}};api.preview.mockResolvedValueOnce(blocked).mockResolvedValueOnce({...blocked,blocked:false,reasons:[],counts:{pending_trades:0,active_events:0}});await act(async()=>root.render(h(SystemModulesSettings,{systemId:'s'})));await submit();await submit();expect(api.preview).toHaveBeenCalledTimes(2);expect(api.save).not.toHaveBeenCalled();expect(host.textContent).toContain('Combinação válida. Confirme para aplicar.');});

it('requires a separate confirmation after recalculating a blocked preview',async()=>{
 const response={modules:flags,revision:1,blocked:false,reasons:[],counts:{pending_trades:0,active_events:0}};
 api.preview.mockResolvedValueOnce({...response,blocked:true,reasons:['Troca pendente']}).mockResolvedValueOnce(response);api.save.mockResolvedValue({...response,revision:2});
 await act(async()=>root.render(h(SystemModulesSettings,{systemId:'s'})));await submit();await submit();expect(api.save).not.toHaveBeenCalled();await submit();expect(api.save).toHaveBeenCalledTimes(1);expect(api.preview).toHaveBeenCalledTimes(2);
});
it('keeps preview errors visible and retries without saving',async()=>{
 api.preview.mockRejectedValueOnce(Error('Não foi possível calcular')).mockResolvedValueOnce({modules:flags,revision:1,blocked:false,reasons:[],counts:{pending_trades:0,active_events:0}});
 await act(async()=>root.render(h(SystemModulesSettings,{systemId:'s'})));await submit();expect(host.textContent).toContain('Não foi possível calcular');await submit();expect(api.save).not.toHaveBeenCalled();expect(host.textContent).toContain('Combinação válida');
});

it('defaults legacy responses to enabled and previews active gameplay operations', async () => {
  api.preview.mockImplementation(async (_system, input) => ({
    modules: input.modules, revision: 1, blocked: true, reasons: ['Resolva a missão em andamento.'],
    counts: { pending_trades: 0, active_events: 0, active_encounters: 0, active_missions: 1 },
  }));
  await act(async () => root.render(h(SystemModulesSettings, { systemId: 's' })));
  const missions = host.querySelector<HTMLInputElement>('[aria-label="Missões"]')!;
  expect(missions.checked).toBe(true);
  await act(async () => missions.click());
  await submit();
  expect(api.preview).toHaveBeenCalledWith('s', { modules: { ...flags, missions: false }, expected_revision: 1 });
  expect(host.textContent).toContain('1 missões abertas');
  expect(host.textContent).toContain('Resolva a missão em andamento.');
  expect(api.save).not.toHaveBeenCalled();
});

const toggle = async (label: string) => act(async () => host.querySelector<HTMLInputElement>('[aria-label="' + label + '"]')!.click());

it('explains both directions of a dependency without changing other flags', async () => {
  await act(async () => root.render(h(SystemModulesSettings, {systemId: 's'})));
  await toggle('Inventário');
  expect(host.textContent).toContain('A Loja exige Inventário e Economia.');
  expect(host.textContent).toContain('Trocas exigem Inventário.');
  await toggle('Loja');
  await toggle('Trocas');
  expect(host.textContent).not.toContain('exige');
  await toggle('Loja');
  expect(host.textContent).toContain('A Loja exige Inventário e Economia.');
  expect(host.querySelector<HTMLInputElement>('[aria-label="Inventário"]')!.checked).toBe(false);
  await toggle('Inventário');
  await toggle('Economia');
  expect(host.textContent).toContain('A Loja exige Inventário e Economia.');
  expect(host.textContent).not.toContain('Trocas exigem');
  expect(api.preview).not.toHaveBeenCalled();
  expect(api.save).not.toHaveBeenCalled();
});

it('shows changed flags, active NPCs and a fallback when the server blocks without reasons', async () => {
  api.read.mockResolvedValueOnce({modules: {...flags, community: false}, revision: 1});
  api.preview.mockResolvedValueOnce({blocked: true, reasons: [], counts: {pending_trades: 0, active_events: 0, active_npcs: 2}});
  await act(async () => root.render(h(SystemModulesSettings, {systemId: 's'})));
  await toggle('Comunidade');
  await toggle('NPCs e criaturas');
  await submit();
  expect(host.textContent).toContain('Ativar Comunidade');
  expect(host.textContent).toContain('Desativar NPCs e criaturas');
  expect(host.textContent).toContain('2 NPCs ativos');
  expect(host.textContent).not.toContain('Combinação válida');
  expect(host.querySelector('[role=alert]')).not.toBeNull();
  await toggle('NPCs e criaturas');
  expect(host.textContent).not.toContain('NPCs ativos');
  expect(api.save).not.toHaveBeenCalled();
});

it('invalidates confirmation after a failed save and requires another preview', async () => {
  api.preview.mockResolvedValue({blocked: false, reasons: [], counts: {pending_trades: 0, active_events: 0}});
  api.save.mockRejectedValueOnce(Error('A revisão mudou'));
  await act(async () => root.render(h(SystemModulesSettings, {systemId: 's'})));
  await toggle('Eventos');
  await submit();
  await submit();
  await submit();
  expect(api.save).toHaveBeenCalledTimes(1);
  expect(api.preview).toHaveBeenCalledTimes(2);
});
