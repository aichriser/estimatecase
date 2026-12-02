export function ReviewField() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 1440 900"
      preserveAspectRatio="xMidYMid slice"
      className="pointer-events-none absolute inset-0 h-full w-full"
    >
      <defs>
        <pattern
          id="review-grid"
          width="48"
          height="48"
          patternUnits="userSpaceOnUse"
        >
          <path
            d="M48 0H0V48"
            stroke="#d9faab"
            strokeOpacity=".16"
            fill="none"
          />
        </pattern>
        <radialGradient id="review-glow">
          <stop stopColor="#b0ed88" stopOpacity=".27" />
          <stop offset="1" stopColor="#0a221a" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="review-signal" x1="0%" x2="100%" y1="100%" y2="0%">
          <stop stopColor="#91e3bc" stopOpacity="0" />
          <stop offset=".65" stopColor="#b6efa1" stopOpacity=".8" />
          <stop offset="1" stopColor="#91e3bc" stopOpacity="0" />
        </linearGradient>
      </defs>
      <ellipse cx="915" cy="380" rx="680" ry="570" fill="url(#review-glow)" />
      <path d="M525 0H1440V900H780Z" fill="url(#review-grid)" opacity=".45" />
      <g fill="none" stroke="url(#review-signal)">
        <path d="M-80 790C210 850 267 604 510 635S742 443 947 419 1180 135 1510 90" />
        <path d="M-80 831C190 890 306 662 526 670S758 492 978 452 1180 187 1510 133" />
        <path d="M-80 875C200 950 313 709 541 710S779 534 994 490 1210 222 1510 176" />
        <path d="M-80 923C200 970 330 752 563 749S810 579 1015 532 1236 264 1510 218" />
      </g>
      <g fill="#d1ffa9">
        <circle cx="510" cy="635" r="3" />
        <circle cx="978" cy="452" r="4" />
        <circle cx="541" cy="710" r="2" />
      </g>
    </svg>
  );
}

export function ReviewFlow({
  labels,
}: {
  labels: readonly [string, string, string, string];
}) {
  return (
    <svg
      role="img"
      aria-label={labels.join(' → ')}
      viewBox="0 0 480 228"
      className="mt-8 w-full max-w-[29rem] overflow-visible"
    >
      <defs>
        <linearGradient id="review-flow-tile" x2="0" y2="1">
          <stop stopColor="#e7f6d6" />
          <stop offset="1" stopColor="#c3dfaf" />
        </linearGradient>
        <linearGradient id="review-flow-path">
          <stop stopColor="#6cba99" />
          <stop offset="1" stopColor="#447857" />
        </linearGradient>
      </defs>
      <g fill="none" stroke="url(#review-flow-path)" strokeWidth="2">
        <path d="M149 46h44c51 0 53 65 108 65h15" />
        <path d="M149 111h167" />
        <path d="M149 176h44c51 0 53-65 108-65h15" />
      </g>
      <g fill="#6fa886">
        <circle cx="188" cy="46" r="4" />
        <circle cx="221" cy="111" r="4" />
        <circle cx="188" cy="176" r="4" />
      </g>
      {labels.slice(0, 3).map((label, index) => {
        const top = 24 + 65 * index;
        return (
          <g key={label} transform={`translate(4 ${top})`}>
            <rect
              width="146"
              height="44"
              rx="12"
              fill="url(#review-flow-tile)"
            />
            <path
              d="M19 14h13v16H19zM22 19h7m-7 4h7"
              fill="none"
              stroke="#29523c"
              strokeWidth="1.4"
              strokeLinecap="round"
            />
            <text x="40" y="27" fill="#183628" fontSize="14" fontWeight="600">
              {label}
            </text>
          </g>
        );
      })}
      <rect x="316" y="69" width="158" height="84" rx="18" fill="#163729" />
      <path
        d="m337 110 5 5 10-12"
        stroke="#d7f6a4"
        strokeWidth="2.3"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      <text x="363" y="117" fill="#f3f9ed" fontSize="14" fontWeight="600">
        {labels[3]}
      </text>
    </svg>
  );
}

export function EvidenceMark() {
  return (
    <svg aria-hidden="true" viewBox="0 0 36 36" className="size-9 shrink-0">
      <rect x="1" y="1" width="34" height="34" rx="10" fill="#e2f1d7" />
      <path
        d="M10 18h5l3-6 4 11 2-5h3"
        fill="none"
        stroke="#295b41"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
