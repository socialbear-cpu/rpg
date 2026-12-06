import { describe, expect, it } from 'vitest';
import type { VoiceTable } from '../src/api';
import { getVoiceTableControls, getVoiceTableWriteNotice } from '../src/features/voice-lobby/voice-table-controls';
const table = { phase: 'playing', chat: { can_manage: true, is_member: true, permissions: { view: true, write: true } } } as VoiceTable;
describe('voice table controls', () => {
  it('distinguishes lost connection from closed sessions and denied write access', () => {
    expect(getVoiceTableWriteNotice(table, false)).toBe('Aguarde a reconexão para enviar mensagens.');
    expect(getVoiceTableWriteNotice({ ...table, phase: 'closed' }, true)).toBe('Esta sessão foi encerrada.');
    expect(getVoiceTableWriteNotice({ ...table, chat: { ...table.chat, is_member: false } }, true)).toContain('sem ocupar uma vaga');
  });
  it('allows a connected manager to manage and a participant to write', () => {
    expect(getVoiceTableControls(table, true)).toEqual({ canManage: true, canWrite: true });
    expect(getVoiceTableControls({ ...table, chat: { ...table.chat, can_manage: false } }, true)).toEqual({ canManage: false, canWrite: true });
  });
  it('keeps closed tables read-only while allowing an authorized manager to reopen them', () => {
    expect(getVoiceTableControls({ ...table, phase: 'closed' }, true)).toEqual({ canManage: true, canWrite: false });
  });
  it('blocks actions for stale connection state, observers, and revoked permissions', () => {
    expect(getVoiceTableControls(table, false)).toEqual({ canManage: false, canWrite: false });
    expect(getVoiceTableControls({ ...table, chat: { ...table.chat, is_member: false } }, true).canWrite).toBe(false);
    expect(getVoiceTableControls({ ...table, chat: { ...table.chat, permissions: { ...table.chat.permissions, view: false } } }, true).canWrite).toBe(false);
  });
});
