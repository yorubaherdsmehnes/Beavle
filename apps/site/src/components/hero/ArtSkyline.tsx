// Hero artwork styled with teal (#116E63) and charcoal (#111413).
export function ArtSkyline() {
  return (
    <svg className="absolute inset-0 h-full w-full" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="waterGrad3" x1="0" y1="530" x2="0" y2="900" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#116E63" stopOpacity="0.65" />
          <stop offset="100%" stopColor="#111413" stopOpacity="0.99" />
        </linearGradient>
      </defs>
      <g fill="#111413" stroke="#116E63" strokeOpacity="0.55" strokeWidth="1">
        <rect x="140" y="320" width="75" height="210" />
        <rect x="240" y="250" width="90" height="280" />
        <rect x="360" y="290" width="70" height="240" />
        <rect x="520" y="210" width="85" height="320" />
        <rect x="630" y="275" width="95" height="255" />
        <rect x="810" y="195" width="90" height="335" />
        <rect x="930" y="245" width="110" height="285" />
        <rect x="1070" y="295" width="80" height="235" />
        <rect x="1180" y="230" width="95" height="300" />
      </g>
      <g fill="#116E63" fillOpacity="0.85">
        <rect x="260" y="280" width="14" height="4" />
        <rect x="290" y="310" width="18" height="4" />
        <rect x="545" y="245" width="22" height="4" />
        <rect x="545" y="275" width="16" height="4" />
        <rect x="835" y="235" width="24" height="4" />
        <rect x="835" y="265" width="20" height="4" />
        <rect x="960" y="285" width="26" height="4" />
        <rect x="1205" y="265" width="20" height="4" />
      </g>
      <path d="M140 320L240 250L520 210L810 195L1180 230" stroke="#116E63" strokeOpacity="0.7" strokeWidth="1.4" strokeDasharray="6 4" />
      <circle cx="520" cy="210" r="4.5" fill="#116E63" />
      <circle cx="810" cy="195" r="5" fill="#116E63" />
      <circle cx="1180" cy="230" r="4.5" fill="#F9F7F2" fillOpacity="0.8" />
      <rect x="0" y="530" width="1440" height="370" fill="url(#waterGrad3)" />
      <line x1="0" y1="530" x2="1440" y2="530" stroke="#116E63" strokeOpacity="0.55" strokeWidth="1" />
      <ellipse cx="850" cy="585" rx="260" ry="9" fill="#116E63" fillOpacity="0.28" />
      <ellipse cx="560" cy="635" rx="190" ry="7" fill="#116E63" fillOpacity="0.2" />
    </svg>
  );
}
