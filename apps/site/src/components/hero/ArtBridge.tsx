// Hero artwork, ported as is from BEAVLE_Landing_Page_Preview.html.
export function ArtBridge() {
  return (
    <svg className="absolute inset-0 h-full w-full" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" fill="none" aria-hidden="true">
      <defs>
      <linearGradient id="waterGrad2" x1="0" y1="560" x2="0" y2="900" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stopColor="#1E3A8A" stopOpacity="0.72"/>
      <stop offset="100%" stopColor="#0B0B0D" stopOpacity="0.98"/>
      </linearGradient>
      </defs>
      <path d="M0 560H220V480H310V520H430V430H530V510H670V460H790V535H950V445H1070V500H1220V420H1340V490H1440V560H0Z" fill="#0F172A" fillOpacity="0.72"/>
      <path d="M1010 150L975 560H998L1018 220L1038 560H1061L1026 150H1010Z" fill="#131C33" stroke="#60A5FA" strokeOpacity="0.55" strokeWidth="1.2"/>
      <path d="M420 535L1440 485V502L420 548V535Z" fill="#0B1120"/>
      <g stroke="#38BDF8" strokeOpacity="0.48" strokeWidth="1">
      <line x1="1018" y1="190" x2="640" y2="525"/>
      <line x1="1018" y1="225" x2="710" y2="521"/>
      <line x1="1018" y1="260" x2="780" y2="517"/>
      <line x1="1018" y1="295" x2="850" y2="513"/>
      <line x1="1018" y1="330" x2="920" y2="509"/>
      <line x1="1018" y1="190" x2="1360" y2="489"/>
      <line x1="1018" y1="230" x2="1280" y2="493"/>
      <line x1="1018" y1="270" x2="1200" y2="497"/>
      <line x1="1018" y1="310" x2="1120" y2="501"/>
      </g>
      <circle cx="820" cy="485" r="95" fill="#2563EB" fillOpacity="0.2" stroke="#60A5FA" strokeOpacity="0.6" strokeDasharray="5 5"/>
      <circle cx="820" cy="485" r="42" fill="#38BDF8" fillOpacity="0.24" stroke="#93C5FD" strokeOpacity="0.85"/>
      <rect x="1110" y="128" width="164" height="32" rx="6" fill="#0B1120" fillOpacity="0.88" stroke="#60A5FA" strokeOpacity="0.55"/>
      <text x="1122" y="148" fill="#93C5FD" fontFamily="JetBrains Mono, monospace" fontSize="11" fontWeight="600">OrbitOS™: 94.2</text>
      <rect x="0" y="560" width="1440" height="340" fill="url(#waterGrad2)"/>
      <ellipse cx="480" cy="610" rx="220" ry="10" fill="#60A5FA" fillOpacity="0.22"/>
      <ellipse cx="520" cy="660" rx="150" ry="7" fill="#2563EB" fillOpacity="0.2"/>
    </svg>
  );
}
