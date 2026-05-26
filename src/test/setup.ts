import "@testing-library/jest-dom";

// Sprint 28.9 Item 9: jsdom under vitest serves an opaque-origin window by
// default, which leaves `localStorage` as a placeholder that throws on any
// method call ("localStorage.clear is not a function"). Replace it with a
// minimal in-memory Storage shim so save/load round-trips work in tests.
{
  const memory = new Map<string, string>();
  const shim: Storage = {
    get length() { return memory.size; },
    clear() { memory.clear(); },
    getItem(key: string) { return memory.has(key) ? memory.get(key)! : null; },
    key(i: number) { return Array.from(memory.keys())[i] ?? null; },
    removeItem(key: string) { memory.delete(key); },
    setItem(key: string, value: string) { memory.set(key, String(value)); },
  };
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    writable: true,
    value: shim,
  });
}

Object.defineProperty(window, "matchMedia", {
  writable: true,
  value: (query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => {},
  }),
});

Object.defineProperty(globalThis, 'AudioContext', {
  writable: true,
  value: class {
    destination = {};
    currentTime = 0;
    createGain() {
      return { gain: { value: 0 }, connect: () => {} };
    }
    createOscillator() {
      return {
        type: 'square',
        frequency: {
          value: 0,
          setValueAtTime: () => {},
          exponentialRampToValueAtTime: () => {},
          linearRampToValueAtTime: () => {},
        },
        connect: () => {},
        start: () => {},
        stop: () => {},
      };
    }
    createBiquadFilter() {
      return { type: 'lowpass', frequency: { value: 0 }, Q: { value: 0 }, connect: () => {} };
    }
    createBufferSource() {
      return { buffer: null, connect: () => {}, start: () => {}, stop: () => {} };
    }
    createBuffer(channels: number, length: number) {
      return {
        getChannelData: () => new Float32Array(length),
      };
    }
  },
});

Object.defineProperty(HTMLMediaElement.prototype, 'play', {
  configurable: true,
  writable: true,
  value: () => Promise.resolve(),
});

Object.defineProperty(HTMLMediaElement.prototype, 'pause', {
  configurable: true,
  writable: true,
  value: () => {},
});
