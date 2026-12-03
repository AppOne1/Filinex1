import React, { useEffect, useRef, useState } from 'react';

interface TooltipState {
  text: string;
  x: number;
  y: number;
  placement: 'top' | 'bottom';
}

/**
 * Global RTL Persian Tooltip Layer supporting BOTH desktop mouse hover AND mobile touch/tap.
 * Automatically reads `data-tooltip` from any hovered, focused, or touched element
 * and clamps positioning safely within viewport bounds.
 */
export const GlobalTooltipLayer: React.FC = () => {
  const [tip, setTip] = useState<TooltipState | null>(null);
  const hideTimerRef = useRef<number | null>(null);
  const activeTargetRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const clearHideTimer = () => {
      if (hideTimerRef.current !== null) {
        window.clearTimeout(hideTimerRef.current);
        hideTimerRef.current = null;
      }
    };

    const showForElement = (el: HTMLElement, autoHideMs?: number) => {
      const text = (el.getAttribute('data-tooltip') || '').trim();
      if (!text) return;

      const rect = el.getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0) return;

      const viewportW = window.innerWidth;
      const estimatedHalfW = Math.min(130, Math.max(48, text.length * 3.8));
      const rawX = rect.left + rect.width / 2;
      const clampedX = Math.min(
        Math.max(estimatedHalfW + 10, rawX),
        Math.max(estimatedHalfW + 10, viewportW - estimatedHalfW - 10)
      );

      const placement: 'top' | 'bottom' = rect.top < 54 ? 'bottom' : 'top';
      const y = placement === 'top' ? rect.top - 8 : rect.bottom + 8;

      activeTargetRef.current = el;
      clearHideTimer();
      setTip({ text, x: clampedX, y, placement });

      if (autoHideMs) {
        hideTimerRef.current = window.setTimeout(() => {
          setTip(null);
          activeTargetRef.current = null;
        }, autoHideMs);
      }
    };

    const findTooltipTarget = (node: EventTarget | null): HTMLElement | null => {
      if (!(node instanceof Element)) return null;
      return node.closest<HTMLElement>('[data-tooltip]');
    };

    const handlePointerOver = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      const target = findTooltipTarget(e.target);
      if (target) {
        showForElement(target);
      }
    };

    const handlePointerOut = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      const target = findTooltipTarget(e.target);
      if (target && target === activeTargetRef.current) {
        const next = findTooltipTarget(e.relatedTarget);
        if (next !== target) {
          clearHideTimer();
          setTip(null);
          activeTargetRef.current = null;
        }
      }
    };

    // Mobile touch feedback: show crisp tooltip immediately when finger touches menu/card icon
    const handlePointerDown = (e: PointerEvent) => {
      if (e.pointerType !== 'touch') return;
      const target = findTooltipTarget(e.target);
      if (target) {
        showForElement(target, 1500);
      } else {
        clearHideTimer();
        setTip(null);
        activeTargetRef.current = null;
      }
    };

    const handleFocusIn = (e: FocusEvent) => {
      const target = findTooltipTarget(e.target);
      if (target && target.matches(':focus-visible')) {
        showForElement(target);
      }
    };

    const handleDismiss = () => {
      clearHideTimer();
      setTip(null);
      activeTargetRef.current = null;
    };

    document.addEventListener('pointerover', handlePointerOver, true);
    document.addEventListener('pointerout', handlePointerOut, true);
    document.addEventListener('pointerdown', handlePointerDown, true);
    document.addEventListener('focusin', handleFocusIn, true);
    document.addEventListener('focusout', handleDismiss, true);
    window.addEventListener('scroll', handleDismiss, true);
    window.addEventListener('resize', handleDismiss);

    return () => {
      clearHideTimer();
      document.removeEventListener('pointerover', handlePointerOver, true);
      document.removeEventListener('pointerout', handlePointerOut, true);
      document.removeEventListener('pointerdown', handlePointerDown, true);
      document.removeEventListener('focusin', handleFocusIn, true);
      document.removeEventListener('focusout', handleDismiss, true);
      window.removeEventListener('scroll', handleDismiss, true);
      window.removeEventListener('resize', handleDismiss);
    };
  }, []);

  if (!tip) return null;

  return (
    <div
      role="tooltip"
      dir="rtl"
      style={{
        left: `${tip.x}px`,
        top: `${tip.y}px`,
        transform: tip.placement === 'top' ? 'translate(-50%, -100%)' : 'translate(-50%, 0%)',
      }}
      className="fixed z-[9999] pointer-events-none px-2.5 py-1.5 rounded-lg bg-slate-900/95 dark:bg-slate-100/95 text-white dark:text-slate-900 text-[11px] font-extrabold leading-snug shadow-xl border border-white/15 dark:border-slate-300 max-w-[240px] text-center whitespace-normal animate-[fadeIn_120ms_ease-out]"
    >
      {tip.text}
    </div>
  );
};
