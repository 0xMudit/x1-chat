/** X1's landscape, drawn at the scale of a small page ornament. */
export function Horizon() {
  return (
    <svg className="horizon" width="240" height="76" viewBox="0 0 240 76" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="sun-disc" x2="0" y2="1">
          <stop stopColor="#ffc389" />
          <stop offset="1" stopColor="#fa704c" />
        </linearGradient>
        <linearGradient id="ridge-fade">
          <stop stopColor="white" stopOpacity="0" />
          <stop offset=".23" stopColor="white" />
          <stop offset=".77" stopColor="white" />
          <stop offset="1" stopColor="white" stopOpacity="0" />
        </linearGradient>
        <mask id="ridge-edges">
          <rect width="240" height="76" fill="url(#ridge-fade)" />
        </mask>
      </defs>
      <circle cx="125" cy="32" r="26" fill="url(#sun-disc)" />
      <g mask="url(#ridge-edges)">
        <path d="m0 48 42-11 19 4 26-9 17 5 9-2 19 8 22-14 8 2 8-3 35 12 35 5v22H0Z" className="ridge-cut"/>
        <path d="m0 48 42-11 19 4 26-9 17 5 9-2 19 8 22-14 8 2 8-3 35 12 35 5v10H0Z" fill="currentColor" opacity=".36"/>
        <path d="m0 41 19-2 29 9 29-5 15-5 28 11 9-2 11 2 37-11 23 5 19-3 21 5v16H0Z" className="ridge-cut"/>
        <path d="m0 41 19-2 29 9 29-5 15-5 28 11 9-2 11 2 37-11 23 5 19-3 21 5v11H0Z" fill="currentColor" opacity=".65"/>
        <path d="m0 51 30-8 13 4 9-2 37 9 16 2H0Zm143 5 22-4 17-6 12 2 26-7 20 2v13Z" className="ridge-cut"/>
        <g stroke="currentColor" strokeLinecap="round">
          <path d="M4 56h232m-184 4h40m60 0h43m-92 0h35m-23 4h17m-27 3h10m5 0h5m-11 4h8" />
          <path d="M15 30h45m8 0h7m91-10h27m-15 4h34" opacity=".55" />
        </g>
      </g>
      <path d="M80 18q4 0 6 3 1-4 6-5m-26 8q3 0 4.5 2 1-3 4-3" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round"/>
    </svg>
  )
}
