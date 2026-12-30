// A helper thread of tinyasr-worker.js: the same WebAssembly module on the
// shared memory, with its own stack and thread-local storage. It runs its share
// of every parallel step (see parallelFor there).
self.onmessage = ({ data: w }) => {
  const ex = new WebAssembly.Instance(w.module, {
    env: {
      memory: w.memory,
      now: () => performance.now() / 1000,
      parallel_for() { throw new Error('nested parallel step'); },
    },
  }).exports;
  ex.__stack_pointer.value = w.stackTop;
  ex.__wasm_init_tls(w.tls);
  const { ctl, spin } = w;
  self.postMessage('up');
  let seen = 0;
  for (;;) {
    for (let k = 0; Atomics.load(ctl, 0) === seen; k++) if (k > spin) Atomics.wait(ctl, 0, seen);
    seen = Atomics.load(ctl, 0);
    const n = ctl[1];
    const task = ctl[4];
    const ctx = ctl[5];
    for (let i; (i = Atomics.add(ctl, 2, 1)) < n;) ex.tinyasr_web_task(task, ctx, i);
    Atomics.add(ctl, 3, 1);
    Atomics.notify(ctl, 3);
  }
};
