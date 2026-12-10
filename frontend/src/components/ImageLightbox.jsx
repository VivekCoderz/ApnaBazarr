import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, ChevronLeft, ChevronRight, ZoomIn, ZoomOut } from 'lucide-react';
import { cloudinaryImage } from '../utils/format';

// Full-screen photo viewer for the product page. Tap/click the photo to zoom 2.5x at
// that spot; move the mouse or drag a finger to look around; tap again to zoom out.
// Arrows / swipe change photo, Esc closes.
const ZOOM = 2.5;

export default function ImageLightbox({ images, index, alt, onClose, onIndexChange }) {
  const [zoomed, setZoomed] = useState(false);
  const [origin, setOrigin] = useState({ x: 50, y: 50 });
  const imgRef = useRef(null);
  const swipe = useRef(null);
  const count = images.length;

  const go = (step) => {
    setZoomed(false);
    onIndexChange((index + step + count) % count);
  };

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowRight' && count > 1) go(1);
      else if (e.key === 'ArrowLeft' && count > 1) go(-1);
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = prevOverflow; };
  });

  // Pointer position over the photo, in percent (the zoom's focal point)
  const pointAt = (e) => {
    const r = imgRef.current.getBoundingClientRect();
    return {
      x: Math.min(100, Math.max(0, ((e.clientX - r.left) / r.width) * 100)),
      y: Math.min(100, Math.max(0, ((e.clientY - r.top) / r.height) * 100))
    };
  };

  const onPointerDown = (e) => { swipe.current = { x: e.clientX, y: e.clientY, moved: false }; };
  const onPointerMove = (e) => {
    if (swipe.current && Math.hypot(e.clientX - swipe.current.x, e.clientY - swipe.current.y) > 8) swipe.current.moved = true;
    // Zoomed: follow the mouse, or the finger while it is down
    if (zoomed && (e.pointerType === 'mouse' || swipe.current)) setOrigin(pointAt(e));
  };
  const onPointerUp = (e) => {
    const s = swipe.current;
    swipe.current = null;
    if (!s) return;
    const dx = e.clientX - s.x;
    if (!zoomed && count > 1 && Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(e.clientY - s.y)) { go(dx < 0 ? 1 : -1); return; }
    if (s.moved) return;
    if (!zoomed) setOrigin(pointAt(e));
    setZoomed(z => !z);
  };

  return createPortal(
    <div className="fixed inset-0 z-[80] flex flex-col bg-black/95 text-white animate-fade-in" role="dialog" aria-modal="true" aria-label={`${alt}: photo ${index + 1} of ${count}`}>
      <div className="flex items-center justify-between px-3 py-2 sm:px-5">
        <span className="text-sm font-semibold text-white/80">{index + 1} / {count}</span>
        <div className="flex items-center gap-1">
          <button type="button" onClick={() => setZoomed(z => !z)} className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-white/10" aria-label={zoomed ? 'Zoom out' : 'Zoom in'}>
            {zoomed ? <ZoomOut className="h-5 w-5" /> : <ZoomIn className="h-5 w-5" />}
          </button>
          <button type="button" onClick={onClose} className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-white/10" aria-label="Close">
            <X className="h-6 w-6" />
          </button>
        </div>
      </div>

      <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden px-2 sm:px-16">
        <img
          ref={imgRef}
          src={cloudinaryImage(images[index], 1600)}
          alt={alt}
          draggable="false"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={() => { swipe.current = null; }}
          style={{ transform: zoomed ? `scale(${ZOOM})` : 'none', transformOrigin: `${origin.x}% ${origin.y}%`, touchAction: 'none' }}
          className={`max-h-full max-w-full select-none object-contain transition-transform duration-300 ease-out ${zoomed ? 'cursor-zoom-out' : 'cursor-zoom-in'}`}
        />
        {count > 1 && (
          <>
            <button type="button" onClick={() => go(-1)} className="absolute left-2 top-1/2 z-10 hidden h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 hover:bg-white/20 sm:flex" aria-label="Previous photo">
              <ChevronLeft className="h-6 w-6" />
            </button>
            <button type="button" onClick={() => go(1)} className="absolute right-2 top-1/2 z-10 hidden h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 hover:bg-white/20 sm:flex" aria-label="Next photo">
              <ChevronRight className="h-6 w-6" />
            </button>
          </>
        )}
      </div>

      <p className="px-4 pt-2 text-center text-xs text-white/60">
        {zoomed ? 'Move to look around · tap to zoom out' : `Tap the photo to zoom${count > 1 ? ' · swipe for more photos' : ''}`}
      </p>
      {count > 1 && (
        <div className="flex justify-center gap-2 overflow-x-auto px-4 py-3 no-scrollbar">
          {images.map((img, i) => (
            <button
              key={i}
              type="button"
              onClick={() => { setZoomed(false); onIndexChange(i); }}
              className={`h-14 w-14 shrink-0 overflow-hidden rounded-md border-2 ${i === index ? 'border-white' : 'border-transparent opacity-60 hover:opacity-100'}`}
              aria-label={`Show photo ${i + 1}`}
              aria-current={i === index ? 'true' : undefined}
            >
              <img src={cloudinaryImage(img, 120)} alt="" className="h-full w-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>,
    document.body
  );
}
