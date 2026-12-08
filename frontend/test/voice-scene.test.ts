import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { VoiceScene } from '../src/features/voice-lobby/voice-scene';

const participants=[{character_id:'a',character_name:'Ayla',x:35,y:60}];
describe('voice table scene',()=>{
  it('renders the persisted scene and tokens with their actual character names',()=>{const html=renderToStaticMarkup(createElement(VoiceScene,{scene:'forest',imageUrl:null,participants,canManage:true,busy:false,onMove:vi.fn()}));expect(html).toContain('data-scene="forest"');expect(html).toContain('Ayla');expect(html).toContain('left:35%');expect(html).toContain('top:60%');});
  it('keeps player tokens visible but disables movement for ordinary players',()=>{const html=renderToStaticMarkup(createElement(VoiceScene,{scene:'ruins',imageUrl:null,participants,canManage:false,busy:false,onMove:vi.fn()}));expect(html).toMatch(/<button[^>]*disabled/);expect(html).toContain('Ayla');});
  it('only loads HTTPS scenario images',()=>{const html=renderToStaticMarkup(createElement(VoiceScene,{scene:'ruins',imageUrl:'javascript:alert(1)',participants,canManage:false,busy:false,onMove:vi.fn()}));expect(html).not.toContain('javascript:');});
});
