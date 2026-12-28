import { getValidAccessToken } from '../../supabase-auth';

// A single shared instance can wake readers immediately. Polling covers separate workers.
export function listenForChat(path:string, refresh:()=>void, masterChat?:string) {
  const controller = new AbortController();
  let retry: ReturnType<typeof setTimeout> | undefined;
  let pending: ReturnType<typeof setTimeout> | undefined;
  async function open() {
    try {
      if (document.hidden) return;
      const token = await getValidAccessToken();
      if (!token || controller.signal.aborted) return;
      const response = await fetch(path,{
        signal:controller.signal,cache:'no-store',
        ...(masterChat ? {method:'POST',body:JSON.stringify({action:'read',chat:masterChat})} : {}),
        headers:{Authorization:'Bearer '+token,Accept:'text/event-stream',...(masterChat ? {'Content-Type':'application/json'} : {})},
      });
      if (!response.ok || !response.headers.get('Content-Type')?.includes('text/event-stream')) return;
      const reader = response.body?.pipeThrough(new TextDecoderStream()).getReader();
      if (!reader) return;
      let buffer='';
      while (!controller.signal.aborted) {
        const {value,done} = await reader.read();
        if (done) break;
        buffer+=value;
        const frames=buffer.split('\n\n');
        buffer=frames.pop() ?? '';
        if (!document.hidden && frames.includes('data: refresh') && !pending) {
          pending=setTimeout(()=>{pending=undefined;refresh();},120);
        }
      }
    } catch {
      // Connection failures fall back to the existing authenticated refresh.
    } finally {
      if (!controller.signal.aborted) retry=setTimeout(open,5000);
    }
  }
  void open();
  return () => {controller.abort();clearTimeout(retry);clearTimeout(pending);};
}
