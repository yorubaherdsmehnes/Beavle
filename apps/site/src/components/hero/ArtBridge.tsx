// Hero artwork styled with navy (#162B49) and charcoal (#111413).
export function ArtBridge() {
  return (
    <svg className="absolute inset-0 h-full w-full" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="waterGrad2" x1="0" y1="560" x2="0" y2="900" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#162B49" stopOpacity="0.72" />
          <stop offset="100%" stopColor="#111413" stopOpacity="0.99" />
        </linearGradient>
      </defs>
      <path d="M0 560H220V480H310V520H430V430H530V510H670V460H790V535H950V445H1070V500H1220V420H1340V490H1440V560H0Z" fill="#111413" fillOpacity="0.82" />
      <path d="M1010 150L975 560H998L1018 220L1038 560H1061L1026 150H1010Z" fill="#162B49" stroke="#F9F7F2" strokeOpacity="0.45" strokeWidth="1.2" />
      <path d="M420 535L1440 485V502L420 548V535Z" fill="#111413" />
      <g stroke="#F9F7F2" strokeOpacity="0.38" strokeWidth="1">
        <line x1="1018" y1="190" x2="640" y2="525" />
        <line x1="1018" y1="225" x2="710" y2="521" />
        <line x1="1018" y1="260" x2="780" y2="517" />
        <line x1="1018" y1="295" x2="850" y2="513" />
        <line x1="1018" y1="330" x2="920" y2="509" />
        <line x1="1018" y1="190" x2="1360" y2="489" />
        <line x1="1018" y1="230" x2="1280" y2="493" />
        <line x1="1018" y1="270" x2="1200" y2="497" />
        <line x1="1018" y1="310" x2="1120" y2="501" />
      </g>
      <circle cx="820" cy="485" r="95" fill="#162B49" fillOpacity="0.35" stroke="#F9F7F2" strokeOpacity="0.5" strokeDasharray="5 5" />
      <circle cx="820" cy="485" r="42" fill="#162B49" fillOpacity="0.5" stroke="#F9F7F2" strokeOpacity="0.75" />
      <rect x="1110" y="128" width="164" height="32" rx="6" fill="#111413" fillOpacity="0.92" stroke="#F9F7F2" strokeOpacity="0.45" />
      <text x="1122" y="148" fill="#F9F7F2" fontFamily="Inter, sans-serif" fontSize="11" fontWeight="600">OrbitOS™: 94.2</text>
      <rect x="0" y="560" width="1440" height="340" fill="url(#waterGrad2)" />
      <ellipse cx="480" cy="610" rx="220" ry="10" fill="#162B49" fillOpacity="0.45" />
      <ellipse cx="520" cy="660" rx="150" ry="7" fill="#162B49" fillOpacity="0.35" />
    </svg>
  );
}
