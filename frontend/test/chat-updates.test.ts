// @vitest-environment node
import {expect,it} from 'vitest';
import {signalChat,watchChat} from '../src/server/chat-updates';

it('signals only the selected room and transmits no conversation data',async()=>{
  const controller = new AbortController();
  const stream = watchChat('a',controller.signal);
  const reader = stream.body!.getReader();
  const decode = new TextDecoder();
  expect(decode.decode((await reader.read()).value)).toContain('connected');
  signalChat('b');
  signalChat('a');
  expect(decode.decode((await reader.read()).value)).toBe('data: refresh\n\n');
  controller.abort();
  expect((await reader.read()).done).toBe(true);
});
