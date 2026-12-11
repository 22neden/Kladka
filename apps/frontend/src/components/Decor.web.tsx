import React from 'react';

/** Soft green radial light behind mockups and cards. */
export function Glow({ size, top, left, right, bottom, opacity = 1 }: { size: number; top?: number; left?: number; right?: number; bottom?: number; opacity?: number }) {
  return <div aria-hidden style={{ position: 'absolute', width: size, height: size, top, left, right, bottom, opacity, pointerEvents: 'none', borderRadius: '50%', background: 'radial-gradient(closest-side, rgba(34,214,90,0.38), rgba(34,214,90,0.12) 55%, transparent)', filter: 'blur(8px)' }} />;
}

/** Fine dot grid that fades out toward the edges. */
export function Dots({ fade = 'center' }: { fade?: 'center' | 'left' | 'right' }) {
  const at = fade === 'left' ? '20% 50%' : fade === 'right' ? '80% 50%' : '50% 45%';
  const mask = `radial-gradient(ellipse 60% 70% at ${at}, #000 30%, transparent 75%)`;
  return <div aria-hidden style={{ position: 'absolute', inset: 0, pointerEvents: 'none', backgroundImage: 'radial-gradient(rgba(13,18,11,0.16) 1px, transparent 1.6px)', backgroundSize: '18px 18px', WebkitMaskImage: mask, maskImage: mask }} />;
}
