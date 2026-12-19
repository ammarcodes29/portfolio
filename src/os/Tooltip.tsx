import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { desktopRoot } from './launch';

/**
 * The yellow hover tip. Any element inside the desktop with `data-tip` gets
 * one after the pointer rests on it; pressing a button hides it until the
 * pointer moves to something else.
 */
export default function Tooltip() {
  const [tip, setTip] = useState<{ text: string; x: number; y: number } | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = desktopRoot();
    if (!root) return;
    let show = 0, hide = 0;
    let current: Element | null = null;
    let at = { x: 0, y: 0 };
    const local = (e: PointerEvent) => {
      const r = root.getBoundingClientRect();
      const k = r.width / root.offsetWidth || 1;
      return { x: (e.clientX - r.left) / k, y: (e.clientY - r.top) / k };
    };
    const clear = () => { clearTimeout(show); clearTimeout(hide); setTip(null); };
    const move = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      at = local(e);
      const el = e.target instanceof Element ? e.target.closest('[data-tip]') : null;
      if (el === current) return;
      current = el;
      clear();
      if (!el) return;
      show = window.setTimeout(() => {
        const text = el.getAttribute('data-tip');
        if (!text || !el.isConnected) return;
        setTip({ text, x: at.x, y: at.y + 20 });
        hide = window.setTimeout(() => setTip(null), 5000);
      }, 550);
    };
    root.addEventListener('pointermove', move);
    root.addEventListener('pointerdown', clear);
    root.addEventListener('pointerleave', () => { current = null; clear(); });
    return () => {
      root.removeEventListener('pointermove', move);
      root.removeEventListener('pointerdown', clear);
      clear();
    };
  }, []);

  // keep the tip on screen
  useLayoutEffect(() => {
    const el = ref.current, root = desktopRoot();
    if (!el || !root || !tip) return;
    const maxX = root.offsetWidth - el.offsetWidth - 2;
    const maxY = root.offsetHeight - el.offsetHeight - 2;
    el.style.left = `${Math.max(2, Math.min(maxX, tip.x))}px`;
    el.style.top = `${tip.y > maxY ? tip.y - 40 : tip.y}px`;
  }, [tip]);

  if (!tip) return null;
  return <div ref={ref} className="tooltip" role="tooltip" style={{ left: tip.x, top: tip.y }}>{tip.text}</div>;
}
