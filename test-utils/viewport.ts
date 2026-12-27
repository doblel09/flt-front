type Listener = () => void;

const listeners = new Set<Listener>();
let current = 0;

/** Simula el ancho de la ventana para las consultas `min-width` (jsdom no trae `matchMedia`). */
export function setViewport(width: number) {
  current = width;
  window.matchMedia = ((query: string) => {
    const min = /min-width:\s*(\d+)px/.exec(query);
    return {
      get matches() {
        return min ? current >= Number(min[1]) : false;
      },
      media: query,
      onchange: null,
      addEventListener: (_type: string, listener: EventListenerOrEventListenerObject) => {
        listeners.add(listener as Listener);
      },
      removeEventListener: (_type: string, listener: EventListenerOrEventListenerObject) => void listeners.delete(listener as Listener),
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    };
  }) as typeof window.matchMedia;
  listeners.forEach((listener) => listener());
}

export function resetViewport() {
  listeners.clear();
  Reflect.deleteProperty(window, "matchMedia");
}
