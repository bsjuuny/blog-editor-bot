"use client";

import { useRef, useCallback } from "react";

export function useDebouncedCallback<T extends (...args: Parameters<T>) => unknown>(
  fn: T,
  delay = 500
): T {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastCall = useRef<number>(0);

  return useCallback(
    (...args: Parameters<T>) => {
      const now = Date.now();
      if (now - lastCall.current < delay) return;
      lastCall.current = now;
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => {
        fn(...args);
      }, 0);
    },
    [fn, delay]
  ) as T;
}
