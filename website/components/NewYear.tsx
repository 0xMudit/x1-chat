"use client";

import { useSyncExternalStore, type ReactNode } from "react";
import { X } from "lucide-react";
import styles from "./NewYear.module.css";

const dismissal = "x1-new-year-dismissed";
let hiddenYear = 0;

function visibleYear() {
  const now = new Date();
  const year = now.getFullYear();
  const holiday = now.getMonth() === 11 && now.getDate() === 31
    ? year + 1
    : now.getMonth() === 0 && now.getDate() <= 7 ? year : 0;
  if (!holiday || holiday === hiddenYear) return 0;
  try {
    if (sessionStorage.getItem(dismissal) === String(holiday)) return 0;
  } catch { /* In-memory dismissal still works with storage disabled. */ }
  return holiday;
}

function subscribe(refresh: () => void) {
  let timer: number;
  function schedule() {
    window.clearTimeout(timer);
    const now = new Date();
    const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    timer = window.setTimeout(schedule, midnight.getTime() - now.getTime() + 50);
    refresh();
  }
  schedule();
  document.addEventListener("visibilitychange", schedule);
  window.addEventListener("pageshow", schedule);
  window.addEventListener(dismissal, refresh);
  return () => {
    window.clearTimeout(timer);
    document.removeEventListener("visibilitychange", schedule);
    window.removeEventListener("pageshow", schedule);
    window.removeEventListener(dismissal, refresh);
  };
}

function useYear() {
  return useSyncExternalStore(subscribe, visibleYear, () => 0);
}

function Firework() {
  return (
    <svg viewBox="0 0 90 54" className={styles.firework} aria-hidden="true" focusable="false">
      <g transform="translate(54 26)" fill="currentColor">
        {Array.from({length: 16}, (_, i) => (
          <g key={i} transform={`rotate(${i * 22.5})`}>
            <path d={i % 2 ? "M0 5v7" : "M0 8v10"} stroke="currentColor" strokeLinecap="round" strokeWidth="1.5"/>
            {i % 2 === 0 && <circle cy="22" r="1.2" />}
          </g>
        ))}
      </g>
      <path fill="#fff0bb" d="M20 20q1 6 6 7-5 1-6 7-1-6-6-7 5-1 6-7M78 5q.8 4 4 5-3.2 1-4 5-.8-4-4-5 3.2-1 4-5"/>
      <circle cx="9" cy="12" r="1.5" fill="#ff9676"/>
      <circle cx="29" cy="43" r="1.4" fill="#ffb578"/>
    </svg>
  );
}

export function NewYear() {
  const year = useYear();
  if (!year) return null;
  function dismiss() {
    hiddenYear = year;
    try { sessionStorage.setItem(dismissal, String(year)); } catch { /* Optional. */ }
    window.dispatchEvent(new Event(dismissal));
  }
  return (
    <div className={styles.ribbon} data-new-year={year}>
      <div className={styles.wish}>
        <Firework />
        <div className={styles.copy}>
          <strong>Happy New Year!</strong>
          <span>Wishing you a bright <b>{year}</b> from X1 Chat.</span>
        </div>
        <Firework />
      </div>
      <button type="button" aria-label="Dismiss New Year greeting" onClick={dismiss}><X size={16} aria-hidden="true"/></button>
    </div>
  );
}

export function FestiveMark({children}: {children: ReactNode}) {
  const year = useYear();
  return (
    <span className={year ? styles.festive : styles.logo}>
      {children}
      {year !== 0 && <svg className={styles.sparkles} viewBox="0 0 60 60" fill="currentColor" aria-hidden="true" focusable="false">
        <path d="M46 0q1 8 8 9-7 1-8 9-1-8-8-9 7-1 8-9"/>
        <path d="M55 15q.5 4 4 5-3.5 1-4 5-.5-4-4-5 3.5-1 4-5M10 39q1 6 6 7-5 1-6 7-1-6-6-7 5-1 6-7"/>
      </svg>}
    </span>
  );
}
