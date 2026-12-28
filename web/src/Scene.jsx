import { useEffect, useRef, useState } from 'react';
import { load, save } from './api.js';

export const GRAPHICS = [['auto', 'Auto'], ['high', 'High'], ['medium', 'Medium'], ['low', 'Low']];
let found; // what this device can do, checked once
async function levelFor(engine) {
  const pick = load('gfx', 'auto');
  if (pick !== 'auto') return pick;
  found ??= engine.supported();
  if (!found || found.slow) return 'low';
  const phone = matchMedia('(pointer: coarse)').matches, strong = (navigator.deviceMemory ?? 4) >= 6 && (navigator.hardwareConcurrency ?? 4) >= 8;
  return load('gfxAuto', phone && !strong ? 'medium' : 'high');
}
// A live 3D scene. Shows "fallback" (pictures) while it loads, on Low, and when the device has no 3D.
export default function Scene({ name, values = {}, className = '', fallback, children }) {
  const box = useRef(null), stage = useRef(null), latest = useRef(values), [ready, setReady] = useState(false), [low, setLow] = useState(() => load('gfx', 'auto') === 'low'), key = JSON.stringify(values);
  latest.current = values;
  useEffect(() => {
    if (low) return undefined;
    let live = true;
    (async () => {
      let engine, quality;
      try { engine = await import('./three/engine.js'); quality = await levelFor(engine); } catch { quality = 'low'; }
      if (!live) return;
      if (quality === 'low') return setLow(true);
      const begin = (q) => {
        try {
          stage.current = engine.mount(box.current, name, latest.current, { quality: q, auto: load('gfx', 'auto') === 'auto', still: matchMedia('(prefers-reduced-motion: reduce)').matches, onReady: () => live && setReady(true),
            onSlow: () => { if (!live) return; const next = q === 'high' ? 'medium' : 'low'; save('gfxAuto', next); stage.current?.stop(); if (next === 'low') { setReady(false); setLow(true); } else begin(next); } });
        } catch (e) { console.warn('3D is off:', e.message); setLow(true); }
      };
      begin(quality);
    })();
    return () => { live = false; stage.current?.stop(); stage.current = null; };
  }, [name, low]);
  useEffect(() => { stage.current?.set(JSON.parse(key)); }, [key]);
  return <div ref={box} className={`scene scene-${name} ${ready && !low ? 'on' : ''} ${low ? 'flat' : ''} ${className}`}>{!ready && <div className="scene-flat">{fallback}</div>}{children && <div className="scene-over">{children}</div>}</div>;
}
