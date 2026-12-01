import React, { useEffect, useRef, useState } from 'react';

interface VirtualThumbstickProps {
  onVectorChange: (dx: number, dy: number) => void;
}

export const VirtualThumbstick: React.FC<VirtualThumbstickProps> = ({
  onVectorChange,
}) => {
  const baseRef = useRef<HTMLDivElement | null>(null);
  const activePointerId = useRef<number | null>(null);
  const [knobOffset, setKnobOffset] = useState({ x: 0, y: 0 });
  const [isPressed, setIsPressed] = useState(false);

  const maxRadius = 38;

  const updateFromClientPos = (clientX: number, clientY: number) => {
    const el = baseRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const rawDx = clientX - cx;
    const rawDy = clientY - cy;
    const dist = Math.hypot(rawDx, rawDy);

    if (dist === 0) {
      setKnobOffset({ x: 0, y: 0 });
      onVectorChange(0, 0);
      return;
    }

    const clamped = Math.min(dist, maxRadius);
    const nx = rawDx / dist;
    const ny = rawDy / dist;

    setKnobOffset({ x: nx * clamped, y: ny * clamped });
    const strength = clamped / maxRadius;
    onVectorChange(nx * strength, ny * strength);
  };

  const resetStick = () => {
    activePointerId.current = null;
    setIsPressed(false);
    setKnobOffset({ x: 0, y: 0 });
    onVectorChange(0, 0);
  };

  // Guarantee zero vector on unmount (e.g. when catching a bug opens modal) or window blur
  useEffect(() => {
    const onBlur = () => resetStick();
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('blur', onBlur);
      onVectorChange(0, 0);
    };
  }, [onVectorChange]);

  return (
    <div
      ref={baseRef}
      role="application"
      aria-label="Movement thumbstick"
      onPointerDown={(e) => {
        e.stopPropagation();
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // ignore if capture unsupported
        }
        activePointerId.current = e.pointerId;
        setIsPressed(true);
        updateFromClientPos(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => {
        if (activePointerId.current !== e.pointerId) return;
        e.stopPropagation();
        updateFromClientPos(e.clientX, e.clientY);
      }}
      onPointerUp={(e) => {
        if (activePointerId.current !== e.pointerId) return;
        e.stopPropagation();
        try {
          e.currentTarget.releasePointerCapture(e.pointerId);
        } catch {
          // ignore
        }
        resetStick();
      }}
      onPointerCancel={(e) => {
        if (activePointerId.current !== e.pointerId) return;
        resetStick();
      }}
      onLostPointerCapture={() => {
        if (activePointerId.current !== null) {
          resetStick();
        }
      }}
      className="touch-none-canvas relative w-28 h-28 rounded-full bg-white/85 backdrop-blur-sm border-2 border-slate-300/90 shadow-md flex items-center justify-center cursor-grab active:cursor-grabbing"
    >
      <div className="w-16 h-16 rounded-full border border-dashed border-slate-300/80 pointer-events-none" />
      <div
        style={{
          transform: `translate3d(${knobOffset.x}px, ${knobOffset.y}px, 0)`,
        }}
        className={`absolute w-12 h-12 rounded-full border-2 border-slate-800 shadow-sm pointer-events-none transition-transform ${
          isPressed
            ? 'bg-emerald-400 duration-0 scale-105'
            : 'bg-emerald-500 duration-150'
        }`}
      >
        <div className="w-4 h-4 rounded-full bg-white/40 mx-auto mt-1.5" />
      </div>
    </div>
  );
};
