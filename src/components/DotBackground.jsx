import React, { useEffect, useRef } from 'react';

// Nền chấm đứng yên của Video AI - Automation: lưới 16px, xanh ngọc, nhiều độ đậm. Chỉ hiện ở giao diện tối.
const GAP = 16;
const LEVELS = 12;
const noise = (x, y) => { const n = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453; return n - Math.floor(n); };

export default function DotBackground() {
  const ref = useRef(null);
  useEffect(() => {
    const canvas = ref.current;
    const context = canvas?.getContext?.('2d');
    if (!context || typeof ResizeObserver === 'undefined') return undefined;
    const draw = () => {
      canvas.width = canvas.offsetWidth;
      canvas.height = canvas.offsetHeight;
      for (let x = GAP; x < canvas.width; x += GAP) for (let y = GAP; y < canvas.height; y += GAP) {
        if (noise(x, y) > .75) continue;
        const level = Math.floor((Math.sin(noise(y, x) * Math.PI * 2) + 1) / 2 * LEVELS);
        if (!level) continue;
        context.fillStyle = `rgba(45, 212, 191, ${(level + .5) / LEVELS * .35})`;
        context.fillRect(x, y, 1.5, 1.5);
      }
    };
    const observer = new ResizeObserver(draw);
    observer.observe(canvas);
    return () => observer.disconnect();
  }, []);
  return <canvas ref={ref} className="dot-background" aria-hidden="true" />;
}
