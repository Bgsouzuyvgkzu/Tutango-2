(function () {
  if (window.parent === window) return;
  const jobs = new Map();
  function post(message) { window.parent.postMessage(message, location.origin); }
  window.addEventListener('message', event => {
    if (event.origin !== location.origin || event.source !== window.parent) return;
    const message = event.data || {}, job = jobs.get(message.id);
    if (!job) return;
    if (message.type === 'tutango:host-response') {
      if (message.error) { job.reject(new Error(message.error)); jobs.delete(message.id); job.cleanup(); return; }
      if (message.stream) {
        const body = new ReadableStream({
          start(controller) { job.controller = controller; },
          cancel() { post({ type: 'tutango:host-cancel', id: message.id }); jobs.delete(message.id); job.cleanup(); },
        });
        job.resolve(new Response(body, { status: message.status, headers: { 'content-type': 'text/event-stream' } }));
      } else {
        job.resolve(new Response(JSON.stringify(message.data), { status: message.status, headers: { 'content-type': 'application/json' } }));
        jobs.delete(message.id); job.cleanup();
      }
    } else if (message.type === 'tutango:host-chunk') {
      if (job.controller) job.controller.enqueue(new Uint8Array(message.bytes));
    } else if (message.type === 'tutango:host-end') {
      message.error ? job.controller?.error(new Error(message.error)) : job.controller?.close();
      jobs.delete(message.id); job.cleanup();
    }
  });
  window.tutangoHostFetch = (url, options = {}) => {
    const id = crypto.randomUUID();
    return new Promise((resolve, reject) => {
      const abort = () => {
        const job = jobs.get(id);
        post({ type: 'tutango:host-cancel', id }); jobs.delete(id); cleanup();
        const error = new DOMException('Cancelled', 'AbortError');
        job?.controller?.error(error); reject(error);
      };
      const cleanup = () => options.signal?.removeEventListener('abort', abort);
      if (options.signal?.aborted) { reject(new DOMException('Cancelled', 'AbortError')); return; }
      jobs.set(id, { resolve, reject, cleanup });
      options.signal?.addEventListener('abort', abort, { once: true });
      post({ type: 'tutango:host-request', id, url: String(url), method: options.method || 'GET', body: options.body || null });
    });
  };
})();
