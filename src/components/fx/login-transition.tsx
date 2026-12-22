"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { useDict } from "@/components/i18n-provider";
import styles from "./login-transition.module.css";

// The root layout survives the sign-in redirect. A fresh dashboard load has
// no preceding login route, so refreshes and ordinary navigation skip this.
export function LoginTransition() {
  const path = usePathname();
  const [previous, setPrevious] = useState(path);
  const [playing, setPlaying] = useState(false);
  if (path !== previous) {
    setPrevious(path);
    setPlaying(previous === "/login" && path === "/");
  }

  useEffect(() => {
    if (!playing) return;
    const dismiss = () => setPlaying(false);
    // Fall back to the normal loading/error UI if the response stalls.
    const timeout = window.setTimeout(dismiss, 4000);
    window.addEventListener("keydown", dismiss);
    return () => {
      window.clearTimeout(timeout);
      window.removeEventListener("keydown", dismiss);
    };
  }, [playing]);

  return playing ? <Arrival onFinish={() => setPlaying(false)} /> : null;
}

function Arrival({ onFinish }: { onFinish: () => void }) {
  const dict = useDict();
  const [settled, setSettled] = useState(false);

  return (
    <div className={styles.overlay} data-settled={settled} role="status"
      onClick={onFinish}
      onAnimationEnd={event => {
        if (event.target === event.currentTarget) onFinish();
      }}>
      <span className="sr-only">{dict.auth.welcomeBack}</span>
      <div aria-hidden className={styles.scene} dir="ltr">
        <div className={styles.halo} onAnimationEnd={() => setSettled(true)} />
        <WalletArt />
        <div className={styles.wordmark}>{dict.common.appName}</div>
      </div>
    </div>
  );
}

function WalletArt() {
  return (
    <svg className={styles.art} viewBox="0 0 340 260" fill="none">
      <defs>
        <linearGradient id="arrival-leather" x2=".85" y2="1">
          <stop stopColor="#566640" />
          <stop offset=".45" stopColor="#334024" />
          <stop offset="1" stopColor="#172312" />
        </linearGradient>
        <linearGradient id="arrival-card" x2=".8" y2="1">
          <stop stopColor="#efffc3" />
          <stop offset=".5" stopColor="#c7f75b" />
          <stop offset="1" stopColor="#7ba323" />
        </linearGradient>
        <linearGradient id="arrival-gold" x2=".8" y2="1">
          <stop stopColor="#fff6c2" />
          <stop offset=".54" stopColor="#e8b550" />
          <stop offset="1" stopColor="#fff3ac" />
        </linearGradient>
        <path id="arrival-star" d="M0 -10Q1 -1 9 0Q1 1 0 10Q-1 1 -9 0Q-1 -1 0 -10" />
        <clipPath id="arrival-face">
          <rect x="76" y="108" width="188" height="121" rx="21" />
        </clipPath>
      </defs>

      <g className={styles.wallet}>
        <rect x="76" y="87" width="186" height="142" rx="21" fill="#182314" stroke="#899660" />
        <rect x="82" y="93" width="174" height="122" rx="16" fill="#0e180c" />

        <g className={styles.rear}>
          <g transform="rotate(12 181 107)">
            <rect x="108" y="57" width="145" height="96" rx="12" fill="#a2ab85" />
            <rect x="108" y="54" width="145" height="96" rx="12" fill="#ebefd7" stroke="#fff" />
            <path d="M113 69H248V84H113Z" fill="#323d28" />
          </g>
        </g>
        <g className={styles.front}>
          <g transform="rotate(-12 151 104)">
            <rect x="82" y="52" width="150" height="95" rx="13" fill="#729320" />
            <rect x="82" y="49" width="150" height="95" rx="13" fill="url(#arrival-card)" stroke="#f3ffce" />
            <rect x="96" y="64" width="24" height="18" rx="4" fill="url(#arrival-gold)" stroke="#9e852e" />
            <path d="M103 64V82M113 64V82M96 73H103M113 73H120" stroke="#896310" strokeWidth=".8" />
            <path d="M129 70q2 3 0 6m4-9q4 6 0 12m4-15q6 9 0 18" stroke="#364516" strokeLinecap="round" strokeWidth="2" />
            <g stroke="#324314" opacity=".25">
              {[22, 27, 32, 37, 42, 47].map(r => <circle key={r} cx="182" cy="101" r={r} />)}
            </g>
          </g>
        </g>

        <rect x="76" y="112" width="188" height="122" rx="21" fill="#141c0e" />
        <rect x="76" y="108" width="188" height="121" rx="21" fill="url(#arrival-leather)" stroke="#a7b57c" />
        <g clipPath="url(#arrival-face)">
          <g stroke="#d6e6a0" opacity=".14">
            {Array.from({ length: 9 }, (_, i) => (
              <rect key={i} x="67" y="129" width="106" height="106" rx="12" transform={`rotate(${i * 10} 120 182)`} />
            ))}
          </g>
          <path className={styles.shine} d="M-50 108H10L-40 230H-100Z" fill="white" opacity=".12" />
        </g>
        <rect x="83" y="115" width="174" height="107" rx="15" stroke="#d5d9a2" strokeOpacity=".58" strokeDasharray="3 4" strokeLinecap="round" />
        <path d="M268 145H218a25 25 0 0 0 0 50h50a4 4 0 0 0 4-4v-42a4 4 0 0 0-4-4Z" fill="#131e10" stroke="#70804d" />
        <circle cx="219" cy="170" r="17" fill="#4d5f34" />
        <g className={styles.seal}>
          <circle cx="219" cy="170" r="18" fill="url(#arrival-card)" />
          <path className={styles.check} d="m211 170 5 5 11-11" pathLength="1" stroke="#25380c" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      </g>
      <g className={styles.sparks} fill="currentColor">
        <use href="#arrival-star" transform="translate(58 83) scale(1.15)" />
        <use href="#arrival-star" transform="translate(292 130) scale(.72)" />
        <use href="#arrival-star" transform="translate(233 36) scale(.85)" />
        <circle cx="47" cy="166" r="2.5" />
        <circle cx="275" cy="93" r="3" />
        <circle cx="101" cy="33" r="2" />
      </g>
    </svg>
  );
}
