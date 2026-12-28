// Signals carry no message content. Every refresh goes through the normal authorization path.
const subscriptions = new Map<string, Set<() => void>>();

export function signalChat(chat: string) {
  subscriptions.get(chat)?.forEach(notify => notify());
}

export function watchChat(chat: string, signal: AbortSignal) {
  let close: () => void;
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const listeners = subscriptions.get(chat) ?? new Set();
      const encoder = new TextEncoder();
      const notify = () => controller.enqueue(encoder.encode('data: refresh\n\n'));
      const abort = () => { close(); controller.close(); };
      const timer = setTimeout(abort,25000);
      close = () => {
        clearTimeout(timer);
        signal.removeEventListener('abort',abort);
        listeners.delete(notify);
        if (!listeners.size) subscriptions.delete(chat);
      };
      listeners.add(notify);
      subscriptions.set(chat,listeners);
      signal.addEventListener('abort',abort,{once:true});
      if (signal.aborted) return abort();
      controller.enqueue(encoder.encode(': connected\n\n'));
    },
    cancel() { close(); },
  });
  return new Response(stream,{headers:{
    'Content-Type':'text/event-stream',
    'Cache-Control':'private, no-store, no-transform',
    'X-Accel-Buffering':'no',
  }});
}
