import { useEffect, useRef, useState } from 'react';

/**
 * Smoothly reveals incoming streamed text character-by-character so bursty
 * server/LLM chunks appear as a responsive, conversational live stream.
 */
export function useSmoothedStream(targetText: string, active: boolean): string {
  const [displayedLength, setDisplayedLength] = useState(() => targetText.length);
  const targetRef = useRef(targetText);
  targetRef.current = targetText;

  useEffect(() => {
    if (!active) {
      setDisplayedLength(0);
      return;
    }

    // If target shrank (new message), reset cleanly
    setDisplayedLength((prev) => (targetText.length < prev ? 0 : prev));
  }, [active, targetText]);

  useEffect(() => {
    if (!active) return;

    const timer = window.setInterval(() => {
      setDisplayedLength((prev) => {
        const goal = targetRef.current.length;
        if (prev >= goal) return prev;
        const remaining = goal - prev;
        // Adaptive step: smooth conversational cadence for small buffers, catches up briskly for large bursts
        const step = remaining > 160 ? Math.ceil(remaining / 8) : remaining > 45 ? 5 : remaining > 14 ? 3 : 2;
        return Math.min(goal, prev + step);
      });
    }, 18);

    return () => window.clearInterval(timer);
  }, [active]);

  if (!active) return '';
  return targetText.slice(0, displayedLength);
}
