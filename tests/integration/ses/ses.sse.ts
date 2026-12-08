import { environment } from '@config/environment';
export async function openSse(route: string, token: string) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 25000);
  const events: Array<any> = []; let ended = false; let failure: unknown;
  try {
    const res = await fetch(environment.backendUrl + route, { headers: { Authorization: 'Bearer ' + token, Accept: 'text/event-stream' }, signal: controller.signal });
    if (!res.ok || !res.body || !res.headers.get('content-type')?.includes('text/event-stream')) throw new Error('SSE connection failed: ' + res.status);
    const reader = res.body.getReader(); const decoder = new TextDecoder();
    const reading = (async () => { let buffer = ''; try { while (true) { const item = await reader.read(); if (item.done) { ended = true; break; } buffer += decoder.decode(item.value, { stream: true }); buffer = buffer.replace(/\r\n/g, '\n'); let split: number; while ((split = buffer.indexOf('\n\n')) >= 0) { const frame = buffer.slice(0, split); buffer = buffer.slice(split + 2); const data = frame.split('\n').filter(x => x.startsWith('data:')).map(x => x.slice(5).trim()).join('\n'); if (data) events.push(JSON.parse(data)); } } } catch (e) { if (!controller.signal.aborted) failure = e; } finally { reader.releaseLock(); } })();
    const until = async (check: () => boolean) => { const deadline = Date.now() + 6000; while (!check()) { if (failure) throw failure; if (Date.now() > deadline || controller.signal.aborted) throw new Error('SSE expectation timed out'); await new Promise(r => setTimeout(r, 25)); } };
    return { events, wait: async (type: string) => { await until(() => events.some(e => e.type === type)); return events.find(e => e.type === type); }, waitEnd: () => until(() => ended), close: async () => { clearTimeout(timer); controller.abort(); await reading; } };
  } catch (e) { clearTimeout(timer); controller.abort(); throw e; }
}
