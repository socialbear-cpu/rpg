import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));
import { VoiceSystemHome } from '../src/features/voice-lobby/voice-system-home';
import { defaultSystemLobbySettings } from '../src/api';

const props = {
  system: { id:'system',slug:'valdoria',name:'Ecos de Valdoria',description:'Uma história do grupo.',cover_image_path:'system/cover.jpg',cover_focus_x:20,cover_focus_y:80,play_mode:['voice'] as ['voice'] },
  character: { id:'character',game_system_id:'system',character_name:'Ayla',attributes:{},status:'active' as const },
  sheetDefinition:null,inventory:null,recordLoading:false,sheetError:null,inventoryError:null,
  onRefreshRecord:vi.fn(),onSwitch:vi.fn(),onOpenTable:vi.fn(),onBackToLobby:vi.fn(),
};
describe('voice system home',()=>{
  it('keeps the owner store visibility setting inside voice sessions',()=>{const html=renderToStaticMarkup(createElement(VoiceSystemHome,{...props,tableId:'table',lobbySettings:{...defaultSystemLobbySettings,hidden_sections:['store']}}));expect(html).not.toContain('Abrir loja');expect(html).toContain('Abrir inventário');});
  it('uses the RPG cover and focal point, without the removed lobby labels',()=>{const html=renderToStaticMarkup(createElement(VoiceSystemHome,props));expect(html).toContain('Banner de Ecos de Valdoria');expect(html).toContain('object-position:20% 80%');expect(html).toContain('system/cover.jpg');expect(html).not.toContain('Meus sistemas / Saguão');expect(html).not.toContain('SISTEMA · RPG POR VOZ');});
  it('provides named icon shortcuts and the real standard header',()=>{const html=renderToStaticMarkup(createElement(VoiceSystemHome,props));for(const label of ['Abrir ficha','Abrir loja','Abrir inventário','Navegação principal'])expect(html).toContain(label);expect(html).toContain('app-header');expect(html).toContain('Ayla');});
  it('keeps a fallback banner when no cover was uploaded',()=>{const html=renderToStaticMarkup(createElement(VoiceSystemHome,{...props,system:{...props.system,cover_image_path:''}}));expect(html).toContain('/images/codex-landscape.png');});
});
