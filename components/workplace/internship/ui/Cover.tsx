import type { CaseStudy } from "../types";

// Flat illustrated covers for the six case files. Pure SVG, no external assets.
export default function Cover({ c }: { c: Pick<CaseStudy, "cover" | "name"> }) {
  const { scene, tint, accent } = c.cover;
  const ink = "#1F2A33";
  return (
    <svg viewBox="0 0 400 170" preserveAspectRatio="xMidYMid slice" role="img" aria-label={`${c.name} illustration`}>
      <rect width="400" height="170" fill={tint} />
      <circle cx="340" cy="34" r="46" fill="#fff" opacity="0.35" />
      <rect y="146" width="400" height="24" fill={ink} opacity="0.07" />
      {scene === "bakery" && (
        <g>
          <rect x="90" y="40" width="220" height="110" rx="6" fill="#fff" />
          <path d="M84 40 h232 l-10 26 h-212 z" fill={accent} />
          {[0, 1, 2, 3, 4, 5, 6, 7].map(i => <path key={i} d={`M${94 + i * 27} 66 q13.5 12 27 0`} fill={i % 2 ? "#fff" : accent} stroke={accent} strokeWidth="1" />)}
          <rect x="104" y="84" width="120" height="52" rx="4" fill="#FBF4EA" stroke="#E3D3BE" />
          {[0, 1, 2, 3].map(i => <circle key={i} cx={124 + i * 27} cy="104" r="10" fill="none" stroke="#C99A5B" strokeWidth="6" />)}
          {[0, 1, 2].map(i => <ellipse key={i} cx={130 + i * 34} cy="126" rx="13" ry="6" fill="#D9A45F" />)}
          <rect x="238" y="84" width="58" height="62" rx="3" fill={accent} opacity="0.85" />
          <circle cx="285" cy="116" r="2.5" fill="#fff" />
          <text x="200" y="58" textAnchor="middle" fontSize="13" fontWeight="700" fill="#fff" letterSpacing="2">OLIVE &amp; OVEN</text>
        </g>
      )}
      {scene === "cafe" && (
        <g>
          <rect x="60" y="34" width="280" height="116" rx="8" fill="#fff" />
          <rect x="74" y="48" width="252" height="88" rx="4" fill="#F4F8F5" stroke="#D6E3DB" />
          {[0, 1, 2].map(i => <path key={i} d={`M${110 + i * 90} 48 v18`} stroke={ink} strokeWidth="1.5" />)}
          {[0, 1, 2].map(i => <path key={`l${i}`} d={`M${100 + i * 90} 66 h20 l-4 8 h-12 z`} fill="#F1C76B" />)}
          <rect x="84" y="108" width="232" height="6" rx="3" fill={accent} />
          {[0, 1, 2, 3, 4, 5].map(i => (
            <g key={i}>
              <circle cx={100 + i * 40} cy="92" r="7" fill={i % 2 ? "#3D4B57" : "#8C6A55"} />
              <rect x={92 + i * 40} y="99" width="16" height="9" rx="2" fill="#2B3640" />
              <rect x={95 + i * 40} y="101" width="10" height="5" rx="1" fill="#9BD4E3" />
            </g>
          ))}
          <path d="M318 130 q-8 -26 6 -40 q4 18 -6 40" fill={accent} />
          <text x="200" y="146" textAnchor="middle" fontSize="10" fontWeight="700" fill={accent} letterSpacing="3">CEDAR DESK · 40 SEATS</text>
        </g>
      )}
      {scene === "falafel" && (
        <g>
          <rect x="120" y="26" width="160" height="124" rx="4" fill="#fff" />
          <rect x="132" y="38" width="136" height="34" rx="3" fill={accent} />
          <text x="200" y="60" textAnchor="middle" fontSize="12" fontWeight="700" fill="#fff" letterSpacing="1.5">FALAFEL ABU SALEH</text>
          <rect x="132" y="82" width="80" height="58" rx="3" fill="#F5EAD3" stroke="#E2CFA6" />
          {[0, 1, 2, 3, 4].map(i => <circle key={i} cx={146 + (i % 3) * 22} cy={100 + Math.floor(i / 3) * 20} r="7" fill="#8A6A2B" />)}
          <path d="M150 80 q6 -10 0 -18 M168 80 q6 -10 0 -18 M186 80 q6 -10 0 -18" stroke="#B9A983" strokeWidth="2" fill="none" opacity="0.7" />
          <rect x="222" y="82" width="46" height="68" rx="3" fill="#3B2F1C" opacity="0.85" />
          {[0, 1, 2, 3, 4, 5].map(i => <circle key={i} cx={52 + i * 12} cy="118" r="7" fill={ink} opacity={0.5 + (i % 2) * 0.2} />)}
          {[0, 1, 2, 3, 4, 5].map(i => <rect key={i} x={46 + i * 12} y="126" width="12" height="24" rx="5" fill={ink} opacity={0.5 + (i % 2) * 0.2} />)}
          <rect x="300" y="110" width="44" height="34" rx="6" fill="#E8573A" />
          <text x="322" y="131" textAnchor="middle" fontSize="9" fontWeight="700" fill="#fff">ORDER</text>
          <circle cx="344" cy="104" r="9" fill="#E8573A" />
          <text x="344" y="108" textAnchor="middle" fontSize="10" fontWeight="700" fill="#fff">!</text>
        </g>
      )}
      {scene === "kitchen" && (
        <g>
          <path d="M70 70 l90 -46 l90 46 v80 h-180 z" fill="#fff" />
          <rect x="96" y="86" width="56" height="40" rx="3" fill="#FCEDEA" stroke="#EAC9C2" />
          <path d="M124 86 v40 M96 106 h56" stroke="#EAC9C2" />
          <rect x="172" y="96" width="40" height="54" rx="3" fill={accent} opacity="0.85" />
          <ellipse cx="300" cy="122" rx="62" ry="16" fill="#C8B9A5" />
          <ellipse cx="300" cy="116" rx="54" ry="13" fill="#F0E3C8" />
          <path d="M256 114 q44 -46 88 0 z" fill="#E7D6AE" />
          {[0, 1, 2, 3, 4].map(i => <circle key={i} cx={272 + i * 14} cy={100 - (i === 2 ? 10 : i % 2 ? 5 : 0)} r="5" fill="#9C6B3E" />)}
          <path d="M282 80 q8 -12 0 -22 M300 74 q8 -12 0 -22 M318 80 q8 -12 0 -22" stroke="#fff" strokeWidth="3" fill="none" opacity="0.9" />
          <text x="160" y="160" textAnchor="middle" fontSize="9" fontWeight="700" fill={accent} letterSpacing="2">ORDERS BY WHATSAPP</text>
        </g>
      )}
      {scene === "knafeh" && (
        <g>
          <ellipse cx="200" cy="112" rx="132" ry="36" fill="#B87333" />
          <ellipse cx="200" cy="106" rx="122" ry="31" fill="#D9823B" />
          <ellipse cx="200" cy="104" rx="114" ry="27" fill={accent} />
          {[0, 1, 2, 3, 4, 5, 6].map(i => <path key={i} d={`M${120 + i * 26} 98 l6 -4`} stroke="#F2B66B" strokeWidth="3" strokeLinecap="round" />)}
          <path d="M230 100 l40 -50" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
          <path d="M226 104 q6 -26 14 -40 M234 104 q2 -22 12 -34" stroke="#FFF7E8" strokeWidth="2" fill="none" />
          <rect x="262" y="34" width="34" height="22" rx="4" fill="#E9E2D6" transform="rotate(-50 279 45)" />
          {[0, 1, 2].map(i => <circle key={i} cx={150 + i * 24} cy="104" r="2.5" fill="#6E9F4E" />)}
          <text x="200" y="160" textAnchor="middle" fontSize="9" fontWeight="700" fill={accent} letterSpacing="2">NEW ZARQA · SINCE 2015</text>
        </g>
      )}
      {scene === "guesthouse" && (
        <g>
          <rect x="110" y="44" width="180" height="106" fill="#EFE7D8" />
          <path d="M104 44 h192" stroke="#D8CBB3" strokeWidth="6" />
          {[0, 1, 2].map(i => <path key={i} d={`M${130 + i * 52} 78 v-12 a14 14 0 0 1 28 0 v12 z`} fill={i === 1 ? "#F6D27A" : accent} opacity={i === 1 ? 1 : 0.85} />)}
          {[0, 1, 2].map(i => <rect key={`w${i}`} x={130 + i * 52} y="92" width="28" height="22" rx="2" fill={accent} opacity="0.85" />)}
          <path d="M182 150 v-22 a10 10 0 0 1 20 0 v22 z" fill="#2E6B4F" />
          <path d="M110 36 q45 14 90 0 q45 14 90 0" stroke={ink} strokeWidth="1" fill="none" />
          {[0, 1, 2, 3, 4, 5, 6, 7].map(i => <circle key={i} cx={122 + i * 22} cy={39 + (i % 2 ? 3 : 0)} r="3" fill="#F6D27A" />)}
          <circle cx="66" cy="40" r="14" fill="#fff" />
          <circle cx="72" cy="36" r="12" fill={tint} />
          <text x="200" y="164" textAnchor="middle" fontSize="9" fontWeight="700" fill={accent} letterSpacing="2">9 ROOMS · ROOFTOP</text>
        </g>
      )}
    </svg>
  );
}
