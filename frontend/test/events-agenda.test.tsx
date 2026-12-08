// @vitest-environment jsdom
import {act,createElement as h}from'react';import{createRoot}from'react-dom/client';import{it,expect,vi,beforeEach,afterEach}from'vitest';import{EventsAgenda}from'../src/features/system-events/events-agenda';import{EventEditor}from'../src/features/system-events/event-editor';
const api=vi.hoisted(()=>({load:vi.fn(),save:vi.fn(),preview:vi.fn(),transition:vi.fn(),history:vi.fn(),futurePreview:vi.fn(),futureSave:vi.fn()}));
vi.mock('../src/api/event-administration',()=>({getEventAgenda:api.load,saveAgendaEvent:api.save,previewEventTime:api.preview,transitionEvent:api.transition,getEventHistory:api.history}));
vi.mock('../src/api/event-participation',()=>({previewFutureEvents:api.futurePreview,updateFutureEvents:api.futureSave}));
vi.mock('../src/api/system-administration',()=>({getAdministrativeLocations:vi.fn().mockResolvedValue({locations:[],total:0,page:1,page_size:20})}));
vi.mock('../src/features/shell/modal',()=>({Modal:({children,actions}:any)=>h('div',{role:'dialog'},children,actions)}));
let host:HTMLDivElement,root:ReturnType<typeof createRoot>;beforeEach(()=>{vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT',true);vi.clearAllMocks();api.load.mockResolvedValue({events:[],days:[],total:0,page:1,page_size:50});host=document.createElement('div');document.body.append(host);root=createRoot(host);});afterEach(async()=>{await act(async()=>root.unmount());host.remove();vi.unstubAllGlobals();});
const click=async(text:string)=>act(async()=>[...host.querySelectorAll('button')].find(b=>b.textContent===text)!.click());
it('offers month/week/list without losing the system scope',async()=>{await act(async()=>root.render(h(EventsAgenda,{systemId:'s'})));expect(host.querySelectorAll('[data-calendar-date]')).toHaveLength(42);await click('Semana');expect(host.querySelectorAll('[data-calendar-date]')).toHaveLength(7);await click('Lista');expect(host.textContent).toContain('Nenhum evento');expect(api.load).toHaveBeenLastCalledWith('s',expect.objectContaining({timezone:'America/Sao_Paulo',page:1,page_size:50}));});
it('keeps the event form when saving conflicts and requires explicit repeated-time choice',async()=>{api.preview.mockResolvedValue({start_options:[{instant:'2026-12-10T22:00:00Z',offset_seconds:-10800}],end_options:[{instant:'2026-12-11T01:00:00Z',offset_seconds:-10800}]});api.save.mockRejectedValue(Error('Conflito de revisão'));await act(async()=>root.render(h(EventsAgenda,{systemId:'s'})));await click('Novo evento');await act(async()=>{const input=host.querySelector('[aria-label="Título do evento"]')!;Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value')!.set!.call(input,'Mesa teste');input.dispatchEvent(new Event('input',{bubbles:true}));});await act(async()=>host.querySelector('form')!.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})));expect(host.textContent).toContain('Conflito de revisão');expect(host.querySelector<HTMLInputElement>('[aria-label="Título do evento"]')!.value).toBe('Mesa teste');expect(api.save).toHaveBeenCalledWith('s',null,expect.objectContaining({expected_revision:1,timezone:'America/Sao_Paulo'}));});

it('previews a future edit before saving and retains the series revision seen when opened',async()=>{
 api.futurePreview.mockResolvedValue({ready:true,occurrences:[]});api.futureSave.mockRejectedValue(Error('A série mudou'));
 const event={id:'e',game_system_id:'s',title:'Mesa',description:null,timezone:'America/New_York',starts_at:'2050-03-01T23:00:30.123Z',ends_at:'2050-03-02T01:00:45.456Z',status:'scheduled',revision:2,series_id:'series',series_ordinal:0,series_revision:7,location_id:'room',location_name:'Taverna',registration_enabled:false,capacity:null,registered_count:0,started_at:null,finished_at:null,cancelled_at:null,created_at:'2050-01-01T00:00Z',updated_at:'2050-01-01T00:00Z'} as const;
 await act(async()=>root.render(h(EventEditor,{systemId:'s',event,zone:'UTC',anchor:'2050-03-01',onSaved:vi.fn(),onClose:vi.fn()})));expect(host.textContent).toContain('Taverna');
 await act(async()=>[...host.querySelectorAll('input[type="checkbox"]')][0]!.dispatchEvent(new MouseEvent('click',{bubbles:true})));
 const submit=()=>act(async()=>host.querySelector('form')!.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})));
 await submit();expect(api.futureSave).not.toHaveBeenCalled();expect(api.futurePreview).toHaveBeenCalledWith('s','e',expect.objectContaining({expected_revision:2,expected_series_revision:7,future_choices:{}}));
 await submit();expect(api.futureSave).toHaveBeenCalledWith('s','e',expect.objectContaining({expected_series_revision:7}));expect(host.textContent).toContain('A série mudou');expect(host.querySelector<HTMLInputElement>('[aria-label="Título do evento"]')!.value).toBe('Mesa');
});

it('shows overdue scheduled events in calendar, list and day details without changing status',async()=>{
 vi.useFakeTimers({toFake:['Date']});vi.setSystemTime(new Date('2026-12-08T12:00:00Z'));
 const base={game_system_id:'s',description:null,timezone:'Pacific/Auckland',starts_at:'2026-12-09T00:30:00+13:00',ends_at:'2026-12-09T01:30:00+13:00',revision:1,registration_enabled:false,registered_count:0,capacity:null};
 const events=[{...base,id:'late',title:'Mesa atrasada',status:'scheduled'},{...base,id:'done',title:'Mesa finalizada',status:'finished'}];
 api.load.mockResolvedValue({events,days:[{date:'2026-12-08',count:2}],total:2,page:1,page_size:50});
 try{
 await act(async()=>root.render(h(EventsAgenda,{systemId:'s',canManage:false})));
 expect(host.querySelector('.events-calendar')?.textContent?.match(/Início atrasado/g)).toHaveLength(1);
 await click('Lista');expect(host.querySelector('.events-list')?.textContent).toContain('Programado');expect(host.querySelector('.events-list')?.textContent?.match(/Início atrasado/g)).toHaveLength(1);
 await click('Mês');await act(async()=>host.querySelector<HTMLButtonElement>('[data-calendar-date="2026-12-08"]')!.click());
 expect(host.querySelector('[role=dialog] .events-list')?.textContent).toContain('Início atrasado');expect(api.transition).not.toHaveBeenCalled();expect(events[0]!.status).toBe('scheduled');
 }finally{vi.useRealTimers();}
});
