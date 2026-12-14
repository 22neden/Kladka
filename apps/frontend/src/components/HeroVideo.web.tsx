import React, { useEffect, useState } from 'react';

// Файли лежать у public/video і потрапляють у збірку за адресою /video/….
const FILE = '/video/kladka-hero-iso';
// Краї ролика розчиняються у фоні сторінки: у відео він трохи сіріший, без цього видно шов.
const fade = (direction: string, edge: string) => {
  const mask = `linear-gradient(${direction}, transparent, #000 ${edge}, #000 calc(100% - ${edge}), transparent)`;
  return { WebkitMaskImage: mask, maskImage: mask };
};

/** Декоративний зациклений ролик без звуку. Хто вимкнув анімації в системі, бачить статичний кадр. */
export function HeroVideo() {
  const [playing, setPlaying] = useState(false);
  // <video> створюємо лише після появи екрана: React може кілька разів починати перший рендер заново,
  // і кожен відкинутий <video> встигав би почати завантаження файлу.
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const frame = requestAnimationFrame(() => setPlaying(true));
    return () => cancelAnimationFrame(frame);
  }, []);
  return <div aria-hidden style={{ width: '100%', aspectRatio: '16 / 9', pointerEvents: 'none', ...fade('to bottom', '16%') }}>
    <div style={{ width: '100%', height: '100%', background: `#EFEFF0 url(${FILE}-poster.jpg) center / cover no-repeat`, ...fade('to right', '8%') }}>
      {playing ? <video autoPlay muted loop playsInline disablePictureInPicture preload="auto" style={{ display: 'block', width: '100%', height: '100%', objectFit: 'cover' }}>
        <source src={`${FILE}.webm`} type="video/webm" />
        <source src={`${FILE}.mp4`} type="video/mp4" />
      </video> : null}
    </div>
  </div>;
}
