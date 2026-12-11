// Hero artwork styled with terracotta (#D85A2A) and charcoal (#111413).
export function ArtDusk() {
  return (
    <svg className="absolute inset-0 h-full w-full" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="waterGrad1" x1="0" y1="540" x2="0" y2="900" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#D85A2A" stopOpacity="0.32" />
          <stop offset="45%" stopColor="#111413" stopOpacity="0.92" />
          <stop offset="100%" stopColor="#111413" stopOpacity="0.99" />
        </linearGradient>
        <linearGradient id="towerWarm" x1="0" y1="200" x2="0" y2="560" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#D85A2A" stopOpacity="0.48" />
          <stop offset="100%" stopColor="#111413" stopOpacity="0.96" />
        </linearGradient>
      </defs>
      <path d="M0 540H120V470H170V510H230V410H295V490H350V360H415V450H475V310H540V430H610V380H680V460H740V270H815V420H880V330H950V440H1020V295H1095V410H1165V350H1235V465H1310V395H1380V485H1440V540H0Z" fill="#111413" fillOpacity="0.82" />
      <rect x="760" y="250" width="68" height="290" fill="url(#towerWarm)" stroke="#D85A2A" strokeOpacity="0.45" strokeWidth="1" />
      <rect x="850" y="305" width="84" height="235" fill="#111413" fillOpacity="0.92" stroke="#D85A2A" strokeOpacity="0.45" strokeWidth="1" />
      <rect x="965" y="220" width="76" height="320" fill="url(#towerWarm)" stroke="#F9F7F2" strokeOpacity="0.28" strokeWidth="1" />
      <rect x="1065" y="280" width="95" height="260" fill="#111413" fillOpacity="0.94" stroke="#D85A2A" strokeOpacity="0.4" strokeWidth="1" />
      <rect x="1185" y="340" width="110" height="200" fill="#111413" fillOpacity="0.88" />
      <line x1="760" y1="210" x2="760" y2="540" stroke="#D85A2A" strokeOpacity="0.42" strokeDasharray="4 4" />
      <line x1="965" y1="180" x2="965" y2="540" stroke="#D85A2A" strokeOpacity="0.55" strokeDasharray="4 4" />
      <circle cx="760" cy="250" r="4" fill="#D85A2A" />
      <circle cx="965" cy="220" r="5" fill="#D85A2A" />
      <circle cx="1065" cy="280" r="4" fill="#F9F7F2" fillOpacity="0.85" />
      <path d="M760 250L965 220L1065 280" stroke="#D85A2A" strokeOpacity="0.6" strokeWidth="1.2" />
      <rect x="0" y="540" width="1440" height="360" fill="url(#waterGrad1)" />
      <ellipse cx="980" cy="590" rx="240" ry="12" fill="#D85A2A" fillOpacity="0.26" />
      <ellipse cx="940" cy="635" rx="180" ry="8" fill="#D85A2A" fillOpacity="0.18" />
      <ellipse cx="1010" cy="685" rx="130" ry="6" fill="#F9F7F2" fillOpacity="0.14" />
      <path d="M0 390L195 455V900H0V390Z" fill="#111413" fillOpacity="0.95" />
      <path d="M195 455L260 510V900H195V455Z" fill="#111413" fillOpacity="0.95" />
      <line x1="35" y1="450" x2="165" y2="492" stroke="#D85A2A" strokeOpacity="0.55" strokeWidth="1.5" />
      <line x1="35" y1="490" x2="165" y2="532" stroke="#F9F7F2" strokeOpacity="0.18" strokeWidth="1" />
    </svg>
  );
}
