import { useEffect, useState } from 'react';

export function CustomCursor() {
  const [enabled, setEnabled] = useState(false);
  const [pos, setPos] = useState({ x: -100, y: -100 });
  const [label, setLabel] = useState<string | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!fine || reduced) return;
    setEnabled(true);

    const onMove = (e: MouseEvent) => {
      setVisible(true);
      setPos({ x: e.clientX, y: e.clientY });
      const target = (e.target as HTMLElement | null)?.closest('[data-cursor]');
      if (target) {
        setLabel(target.getAttribute('data-cursor') || 'Ver imóvel');
      } else {
        setLabel(null);
      }
    };

    const onLeave = () => setVisible(false);

    window.addEventListener('mousemove', onMove, { passive: true });
    document.addEventListener('mouseleave', onLeave);
    return () => {
      window.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseleave', onLeave);
    };
  }, []);

  if (!enabled || !visible) return null;

  return (
    <div
      aria-hidden="true"
      className="fixed top-0 left-0 z-40 pointer-events-none transition-transform duration-150 ease-out"
      style={{
        transform: `translate3d(${pos.x}px, ${pos.y}px, 0) translate(-50%, -50%)`,
      }}
    >
      {label ? (
        <div className="px-3.5 py-2 bg-[#FFFDF9]/95 border border-[#B08D4C] text-[#14161A] text-[10px] uppercase tracking-[0.18em] whitespace-nowrap shadow-sm">
          {label}
        </div>
      ) : (
        <div className="w-4 h-4 rounded-full border border-[#B08D4C]/70" />
      )}
    </div>
  );
}
