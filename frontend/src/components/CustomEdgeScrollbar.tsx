/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState, useRef, useCallback } from 'react';

export const CustomEdgeScrollbar: React.FC = () => {
  const [thumbTop, setThumbTop] = useState(0);
  const [thumbHeight, setThumbHeight] = useState(40);
  const [visible, setVisible] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const trackRef = useRef<HTMLDivElement>(null);
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dragStartY = useRef(0);
  const dragStartScrollY = useRef(0);

  // Update thumb size & position based on current scroll
  const updateScroll = useCallback(() => {
    const scrollY = window.scrollY;
    const docHeight = document.documentElement.scrollHeight;
    const winHeight = window.innerHeight;

    if (docHeight <= winHeight + 10) {
      setThumbHeight(0);
      return;
    }

    const availableTrackHeight = winHeight - 16; // 8px padding top and bottom
    const calculatedThumbHeight = Math.max(36, (winHeight / docHeight) * availableTrackHeight);
    setThumbHeight(calculatedThumbHeight);

    const maxScroll = docHeight - winHeight;
    const scrollRatio = Math.min(1, Math.max(0, scrollY / maxScroll));
    const topPosition = scrollRatio * (availableTrackHeight - calculatedThumbHeight) + 8;
    setThumbTop(topPosition);
  }, []);

  useEffect(() => {
    updateScroll();
    window.addEventListener('scroll', updateScroll, { passive: true });
    window.addEventListener('resize', updateScroll);

    // Watch for DOM height changes (e.g. results loading)
    const observer = new ResizeObserver(() => {
      updateScroll();
    });
    observer.observe(document.body);

    return () => {
      window.removeEventListener('scroll', updateScroll);
      window.removeEventListener('resize', updateScroll);
      observer.disconnect();
    };
  }, [updateScroll]);

  // Reveal scrollbar only when cursor is at or near the right edge
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (isDragging) return;

      const isNearEdge = window.innerWidth - e.clientX <= 25;

      if (isNearEdge) {
        if (hideTimerRef.current) {
          clearTimeout(hideTimerRef.current);
          hideTimerRef.current = null;
        }
        setVisible(true);
      } else {
        if (!hideTimerRef.current && visible) {
          hideTimerRef.current = setTimeout(() => {
            setVisible(false);
            hideTimerRef.current = null;
          }, 350);
        }
      }
    };

    const handleMouseLeave = () => {
      if (!isDragging) {
        setVisible(false);
      }
    };

    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    document.addEventListener('mouseleave', handleMouseLeave);

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseleave', handleMouseLeave);
      if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    };
  }, [visible, isDragging]);

  // Dragging logic
  const handleThumbMouseDown = (e: React.MouseEvent) => {
    e.preventDefault();
    setIsDragging(true);
    setVisible(true);
    dragStartY.current = e.clientY;
    dragStartScrollY.current = window.scrollY;

    const handleMouseMove = (moveEvent: MouseEvent) => {
      const deltaY = moveEvent.clientY - dragStartY.current;
      const winHeight = window.innerHeight;
      const docHeight = document.documentElement.scrollHeight;
      const availableTrackHeight = winHeight - 16;
      const scrollableDistance = availableTrackHeight - thumbHeight;

      if (scrollableDistance > 0) {
        const scrollFactor = (docHeight - winHeight) / scrollableDistance;
        window.scrollTo({
          top: dragStartScrollY.current + deltaY * scrollFactor,
          behavior: 'auto',
        });
      }
    };

    const handleMouseUp = () => {
      setIsDragging(false);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
      hideTimerRef.current = setTimeout(() => {
        setVisible(false);
      }, 500);
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
  };

  // If page doesn't need scrolling, don't render anything
  if (thumbHeight <= 0) return null;

  return (
    <div
      ref={trackRef}
      aria-hidden="true"
      className={`fixed top-0 right-0 w-3 h-full z-50 transition-opacity duration-300 pointer-events-none select-none ${
        visible || isDragging ? 'opacity-100' : 'opacity-0'
      }`}
    >
      {/* Scroll Track subtle backdrop */}
      <div className="absolute inset-y-2 right-0.5 w-1.5 rounded-full bg-black/15 backdrop-blur-sm" />

      {/* Scroll Thumb */}
      <div
        onMouseDown={handleThumbMouseDown}
        style={{
          top: `${thumbTop}px`,
          height: `${thumbHeight}px`,
        }}
        className="absolute right-0.5 w-1.5 rounded-full bg-gradient-to-b from-[#7DD3FC] via-[#38BDF8] to-[#0284C7] shadow-[0_0_10px_rgba(56,189,248,0.8)] pointer-events-auto cursor-pointer hover:w-2.5 hover:right-0.5 transition-all duration-150 active:brightness-125"
      />
    </div>
  );
};
