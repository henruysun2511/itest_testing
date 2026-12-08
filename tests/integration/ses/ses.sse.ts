import { environment } from '@config/environment';

export async function openSse(route: string, token: string, lifetimeMs = 25000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), lifetimeMs);
  const events: Array<any> = [];
  let ended = false;
  let failure: unknown;

  try {
    const response = await fetch(environment.backendUrl + route, {
      headers: { Authorization: 'Bearer ' + token, Accept: 'text/event-stream' },
      signal: controller.signal
    });
    if (!response.ok || !response.body || !response.headers.get('content-type')?.includes('text/event-stream')) {
      throw new Error('SSE connection failed: ' + response.status);
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    const reading = (async () => {
      let buffer = '';
      try {
        while (true) {
          const item = await reader.read();
          if (item.done) {
            ended = true;
            break;
          }
          buffer += decoder.decode(item.value, { stream: true });
          buffer = buffer.replace(/\r\n/g, '\n');
          let split: number;
          while ((split = buffer.indexOf('\n\n')) >= 0) {
            const frame = buffer.slice(0, split);
            buffer = buffer.slice(split + 2);
            const data = frame
              .split('\n')
              .filter((line) => line.startsWith('data:'))
              .map((line) => line.slice(5).trim())
              .join('\n');
            if (data) events.push(JSON.parse(data));
          }
        }
      } catch (error) {
        if (!controller.signal.aborted) failure = error;
      } finally {
        reader.releaseLock();
      }
    })();

    const until = async (check: () => boolean) => {
      const deadline = Date.now() + 6000;
      while (!check()) {
        if (failure) throw failure;
        if (Date.now() > deadline || controller.signal.aborted) throw new Error('SSE expectation timed out');
        await new Promise((resolve) => setTimeout(resolve, 25));
      }
    };

    return {
      events,
      wait: async (type: string) => {
        await until(() => events.some((event) => event.type === type));
        return events.find((event) => event.type === type);
      },
      waitEnd: () => until(() => ended),
      close: async () => {
        clearTimeout(timer);
        controller.abort();
        await reading;
      }
    };
  } catch (error) {
    clearTimeout(timer);
    controller.abort();
    throw error;
  }
}
