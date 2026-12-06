import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type { VoiceTable } from '../src/api';
import { VoiceLobbyPanel } from '../src/features/voice-lobby/voice-lobby-panel';

const table: VoiceTable={chat:{id:'table',game_system_id:'system',name:'Ruínas',description:'A campanha das cinzas',status:'active',created_at:'2026-12-03T00:00:00Z',max_players:2,player_count:2,permissions:{view:true,enter:true,write:true},is_member:false,has_player_seat:false,can_manage:false},host_name:'Rafael',phase:'waiting',scene:'ruins',scene_image_url:null,participants:[{character_id:'a',character_name:'Ayla',x:50,y:50}]};
const props={data:{can_manage:false,tables:[table],messages:[]},loading:false,error:null,busy:false,characterId:'a',draft:'',onDraftChange:vi.fn(),onSend:vi.fn(),onEnter:vi.fn(),onCreate:vi.fn(),onRetry:vi.fn()};
describe('voice lobby',()=>{
  it('shows real tables with occupancy and a single system chat',()=>{const html=renderToStaticMarkup(createElement(VoiceLobbyPanel,props));expect(html).toContain('Ruínas');expect(html).toContain('2 / 2');expect(html).toContain('Chat do sistema');expect(html).toContain('Mesa completa');expect(html).not.toContain('Criar mesa');});
  it('allows an existing member to return to a full table',()=>{const html=renderToStaticMarkup(createElement(VoiceLobbyPanel,{...props,data:{...props.data,tables:[{...table,chat:{...table.chat,is_member:true,has_player_seat:true}}]}}));expect(html).toContain('Voltar à mesa');expect(html).not.toContain('Mesa completa');});
  it('allows managers and existing members to view a closed table without taking a new seat',()=>{const html=renderToStaticMarkup(createElement(VoiceLobbyPanel,{...props,data:{...props.data,tables:[{...table,phase:'closed',chat:{...table.chat,can_manage:true}}]}}));const button=html.match(/<button[^>]*>Ver mesa<\/button>/)?.[0];expect(button).toBeDefined();expect(button).not.toContain('disabled');});
  it('lets a manager open a full active table to manage the scene without taking a seat',()=>{const html=renderToStaticMarkup(createElement(VoiceLobbyPanel,{...props,data:{...props.data,tables:[{...table,phase:'playing',chat:{...table.chat,can_manage:true}}]}}));const button=html.match(/<button[^>]*>Ver mesa<\/button>/)?.[0];expect(button).toBeDefined();expect(button).not.toContain('disabled');});
  it('offers creation only when server grants management',()=>{expect(renderToStaticMarkup(createElement(VoiceLobbyPanel,{...props,data:{...props.data,can_manage:true}}))).toContain('Criar mesa');});
  it('handles an empty system without inventing players or sessions',()=>{const html=renderToStaticMarkup(createElement(VoiceLobbyPanel,{...props,data:{...props.data,tables:[]}}));expect(html).toContain('Nenhuma mesa criada');expect(html).not.toContain('Ruínas de Valdoria');});
  it('offers recovery after a failed request',()=>{const html=renderToStaticMarkup(createElement(VoiceLobbyPanel,{...props,data:null,error:'Falha ao carregar'}));expect(html).toContain('role="alert"');expect(html).toContain('Tentar novamente');expect(html).toContain('Falha ao carregar');});
  it('hides stale data and composer while loading another character',()=>{const html=renderToStaticMarkup(createElement(VoiceLobbyPanel,{...props,loading:true}));expect(html).toContain('Carregando');expect(html).not.toContain('Ruínas');expect(html).not.toContain('<textarea');});
  it('keeps the draft visible but blocks writes and admission until the connection is verified',()=>{
    const html=renderToStaticMarkup(createElement(VoiceLobbyPanel,{...props,draft:'Rascunho da aventura',connected:false,data:{...props.data,tables:[{...table,chat:{...table.chat,is_member:true,has_player_seat:true}}]}}));
    expect(html).toContain('Rascunho da aventura');
    expect(html).toMatch(/<textarea[^>]*disabled/);
    expect(html).toMatch(/<button[^>]*disabled[^>]*>Voltar à mesa/);
  });
  it('keeps manual retry available after disconnection while mutations remain blocked',()=>{
    const html=renderToStaticMarkup(createElement(VoiceLobbyPanel,{...props,connected:false,data:null,error:'Falha temporária'}));
    expect(html).toContain('Tentar novamente');
    expect(html).not.toMatch(/<button[^>]*disabled[^>]*>Tentar novamente/);
  });
});
