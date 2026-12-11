import logoWhite from '@ace/ui/brand/logo-white-lines.png';
import logo from '@ace/ui/brand/logo.png';

/**
 * Sign-in illustration from the approved mockup (v3): an OMR answer sheet, a pencil shading an answer,
 * an exam clock. Decorative only (aria-hidden). The pencil animation lives in globals.css and
 * respects prefers-reduced-motion.
 */
export function SignInArt() {
  return (
    <svg
      className="absolute inset-0 block size-full max-md:inset-auto max-md:top-0 max-md:left-0 max-md:h-auto max-md:w-[130%] max-md:-translate-x-[18.5%] max-md:-translate-y-[5.3%]"
      viewBox="0 0 640 760"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      focusable="false"
    >
      <g transform="rotate(-3 360 380)">
        <rect x="118" y="36" width="500" height="640" rx="24" fill="#24346A" />
        <rect
          x="132"
          y="50"
          width="472"
          height="612"
          rx="16"
          fill="none"
          stroke="#34467F"
          strokeWidth="2"
          strokeDasharray="7 8"
        />
      </g>
      <g transform="rotate(9 120 640)">
        <rect x="-60" y="520" width="300" height="230" rx="10" fill="#8C9BEA" />
        <rect x="-60" y="520" width="40" height="230" fill="#6F7FD6" />
        <rect x="236" y="530" width="8" height="210" fill="#E9ECFC" />
        <image href={logoWhite.src} x="40" y="566" width="130" height="121" />
      </g>
      <g transform="rotate(-7 320 380)">
        <rect x="170" y="74" width="300" height="486" rx="6" fill="#fff" />
        <rect x="170" y="74" width="300" height="14" fill="#EF4535" />
        <image href={logo.src} x="196" y="104" width="30" height="28" />
        <text
          x="234"
          y="125"
          fontFamily="Barlow Condensed, sans-serif"
          fontWeight="800"
          fontSize="19"
          fill="#1A2950"
          letterSpacing=".5"
        >
          ANSWER SHEET
        </text>
        <text x="198" y="160" fontFamily="Inter, sans-serif" fontSize="10" fontWeight="600" fill="#8B93AD">
          Name
        </text>
        <line x1="236" y1="162" x2="444" y2="162" stroke="#D9DCE8" strokeWidth="1.5" />
        <text x="198" y="186" fontFamily="Inter, sans-serif" fontSize="10" fontWeight="600" fill="#8B93AD">
          Roll no.
        </text>
        <rect x="246" y="172" width="14" height="17" rx="2" fill="none" stroke="#D9DCE8" strokeWidth="1.5" />
        <rect x="263" y="172" width="14" height="17" rx="2" fill="none" stroke="#D9DCE8" strokeWidth="1.5" />
        <rect x="280" y="172" width="14" height="17" rx="2" fill="none" stroke="#D9DCE8" strokeWidth="1.5" />
        <rect x="297" y="172" width="14" height="17" rx="2" fill="none" stroke="#D9DCE8" strokeWidth="1.5" />
        <rect x="314" y="172" width="14" height="17" rx="2" fill="none" stroke="#D9DCE8" strokeWidth="1.5" />
        <rect x="331" y="172" width="14" height="17" rx="2" fill="none" stroke="#D9DCE8" strokeWidth="1.5" />
        <line x1="198" y1="204" x2="444" y2="204" stroke="#E8EAF2" strokeWidth="2" />
        <text
          x="216"
          y="234"
          fontFamily="Inter, sans-serif"
          fontSize="11"
          fontWeight="600"
          fill="#8B93AD"
          textAnchor="end"
        >
          1
        </text>
        <circle cx="246" cy="230" r="11" fill="#fff" stroke="#AEB6CE" strokeWidth="1.6" />
        <text
          x="246"
          y="233.3"
          fontFamily="Inter, sans-serif"
          fontSize="9"
          fontWeight="600"
          fill="#AEB6CE"
          textAnchor="middle"
        >
          A
        </text>
        <circle cx="286" cy="230" r="11" fill="#1A2950" />
        <circle cx="326" cy="230" r="11" fill="#fff" stroke="#AEB6CE" strokeWidth="1.6" />
        <text
          x="326"
          y="233.3"
          fontFamily="Inter, sans-serif"
          fontSize="9"
          fontWeight="600"
          fill="#AEB6CE"
          textAnchor="middle"
        >
          C
        </text>
        <circle cx="366" cy="230" r="11" fill="#fff" stroke="#AEB6CE" strokeWidth="1.6" />
        <text
          x="366"
          y="233.3"
          fontFamily="Inter, sans-serif"
          fontSize="9"
          fontWeight="600"
          fill="#AEB6CE"
          textAnchor="middle"
        >
          D
        </text>
        <text
          x="216"
          y="266"
          fontFamily="Inter, sans-serif"
          fontSize="11"
          fontWeight="600"
          fill="#8B93AD"
          textAnchor="end"
        >
          2
        </text>
        <circle cx="246" cy="262" r="11" fill="#fff" stroke="#AEB6CE" strokeWidth="1.6" />
        <text
          x="246"
          y="265.3"
          fontFamily="Inter, sans-serif"
          fontSize="9"
          fontWeight="600"
          fill="#AEB6CE"
          textAnchor="middle"
        >
          A
        </text>
        <circle cx="286" cy="262" r="11" fill="#fff" stroke="#AEB6CE" strokeWidth="1.6" />
        <text
          x="286"
          y="265.3"
          fontFamily="Inter, sans-serif"
          fontSize="9"
          fontWeight="600"
          fill="#AEB6CE"
          textAnchor="middle"
        >
          B
        </text>
        <circle cx="326" cy="262" r="11" fill="#fff" stroke="#AEB6CE" strokeWidth="1.6" />
        <text
          x="326"
          y="265.3"
          fontFamily="Inter, sans-serif"
          fontSize="9"
          fontWeight="600"
          fill="#AEB6CE"
          textAnchor="middle"
        >
          C
        </text>
        <circle cx="366" cy="262" r="11" fill="#1A2950" />
        <text
          x="216"
          y="298"
          fontFamily="Inter, sans-serif"
          fontSize="11"
          fontWeight="600"
          fill="#8B93AD"
          textAnchor="end"
        >
          3
        </text>
        <circle cx="246" cy="294" r="11" fill="#1A2950" />
        <circle cx="286" cy="294" r="11" fill="#fff" stroke="#AEB6CE" strokeWidth="1.6" />
        <text
          x="286"
          y="297.3"
          fontFamily="Inter, sans-serif"
          fontSize="9"
          fontWeight="600"
          fill="#AEB6CE"
          textAnchor="middle"
        >
          B
        </text>
        <circle cx="326" cy="294" r="11" fill="#fff" stroke="#AEB6CE" strokeWidth="1.6" />
        <text
          x="326"
          y="297.3"
          fontFamily="Inter, sans-serif"
          fontSize="9"
          fontWeight="600"
          fill="#AEB6CE"
          textAnchor="middle"
        >
          C
        </text>
        <circle cx="366" cy="294" r="11" fill="#fff" stroke="#AEB6CE" strokeWidth="1.6" />
        <text
          x="366"
          y="297.3"
          fontFamily="Inter, sans-serif"
          fontSize="9"
          fontWeight="600"
          fill="#AEB6CE"
          textAnchor="middle"
        >
          D
        </text>
        <text
          x="216"
          y="330"
          fontFamily="Inter, sans-serif"
          fontSize="11"
          fontWeight="600"
          fill="#8B93AD"
          textAnchor="end"
        >
          4
        </text>
        <circle cx="246" cy="326" r="11" fill="#fff" stroke="#AEB6CE" strokeWidth="1.6" />
        <text
          x="246"
          y="329.3"
          fontFamily="Inter, sans-serif"
          fontSize="9"
          fontWeight="600"
          fill="#AEB6CE"
          textAnchor="middle"
        >
          A
        </text>
        <circle cx="286" cy="326" r="11" fill="#fff" stroke="#AEB6CE" strokeWidth="1.6" />
        <text
          x="286"
          y="329.3"
          fontFamily="Inter, sans-serif"
          fontSize="9"
          fontWeight="600"
          fill="#AEB6CE"
          textAnchor="middle"
        >
          B
        </text>
        <circle cx="326" cy="326" r="11" fill="#1A2950" />
        <circle cx="366" cy="326" r="11" fill="#fff" stroke="#AEB6CE" strokeWidth="1.6" />
        <text
          x="366"
          y="329.3"
          fontFamily="Inter, sans-serif"
          fontSize="9"
          fontWeight="600"
          fill="#AEB6CE"
          textAnchor="middle"
        >
          D
        </text>
        <text
          x="216"
          y="362"
          fontFamily="Inter, sans-serif"
          fontSize="11"
          fontWeight="600"
          fill="#8B93AD"
          textAnchor="end"
        >
          5
        </text>
        <circle cx="246" cy="358" r="11" fill="#fff" stroke="#AEB6CE" strokeWidth="1.6" />
        <text
          x="246"
          y="361.3"
          fontFamily="Inter, sans-serif"
          fontSize="9"
          fontWeight="600"
          fill="#AEB6CE"
          textAnchor="middle"
        >
          A
        </text>
        <circle cx="286" cy="358" r="11" fill="#fff" stroke="#AEB6CE" strokeWidth="1.6" />
        <text
          x="286"
          y="361.3"
          fontFamily="Inter, sans-serif"
          fontSize="9"
          fontWeight="600"
          fill="#AEB6CE"
          textAnchor="middle"
        >
          B
        </text>
        <circle cx="326" cy="358" r="11" fill="#fff" stroke="#AEB6CE" strokeWidth="1.6" />
        <text
          x="326"
          y="361.3"
          fontFamily="Inter, sans-serif"
          fontSize="9"
          fontWeight="600"
          fill="#AEB6CE"
          textAnchor="middle"
        >
          C
        </text>
        <circle cx="366" cy="358" r="11" fill="#fff" stroke="#AEB6CE" strokeWidth="1.6" />
        <text
          x="366"
          y="361.3"
          fontFamily="Inter, sans-serif"
          fontSize="9"
          fontWeight="600"
          fill="#AEB6CE"
          textAnchor="middle"
        >
          D
        </text>
        <circle className="sg-fill" cx="326" cy="358" r="12" fill="#1A2950" />
        <text
          x="216"
          y="394"
          fontFamily="Inter, sans-serif"
          fontSize="11"
          fontWeight="600"
          fill="#8B93AD"
          textAnchor="end"
        >
          6
        </text>
        <circle cx="246" cy="390" r="11" fill="#fff" stroke="#AEB6CE" strokeWidth="1.6" />
        <text
          x="246"
          y="393.3"
          fontFamily="Inter, sans-serif"
          fontSize="9"
          fontWeight="600"
          fill="#AEB6CE"
          textAnchor="middle"
        >
          A
        </text>
        <circle cx="286" cy="390" r="11" fill="#fff" stroke="#AEB6CE" strokeWidth="1.6" />
        <text
          x="286"
          y="393.3"
          fontFamily="Inter, sans-serif"
          fontSize="9"
          fontWeight="600"
          fill="#AEB6CE"
          textAnchor="middle"
        >
          B
        </text>
        <circle cx="326" cy="390" r="11" fill="#fff" stroke="#AEB6CE" strokeWidth="1.6" />
        <text
          x="326"
          y="393.3"
          fontFamily="Inter, sans-serif"
          fontSize="9"
          fontWeight="600"
          fill="#AEB6CE"
          textAnchor="middle"
        >
          C
        </text>
        <circle cx="366" cy="390" r="11" fill="#fff" stroke="#AEB6CE" strokeWidth="1.6" />
        <text
          x="366"
          y="393.3"
          fontFamily="Inter, sans-serif"
          fontSize="9"
          fontWeight="600"
          fill="#AEB6CE"
          textAnchor="middle"
        >
          D
        </text>
        <text
          x="216"
          y="426"
          fontFamily="Inter, sans-serif"
          fontSize="11"
          fontWeight="600"
          fill="#8B93AD"
          textAnchor="end"
        >
          7
        </text>
        <circle cx="246" cy="422" r="11" fill="#fff" stroke="#AEB6CE" strokeWidth="1.6" />
        <text
          x="246"
          y="425.3"
          fontFamily="Inter, sans-serif"
          fontSize="9"
          fontWeight="600"
          fill="#AEB6CE"
          textAnchor="middle"
        >
          A
        </text>
        <circle cx="286" cy="422" r="11" fill="#fff" stroke="#AEB6CE" strokeWidth="1.6" />
        <text
          x="286"
          y="425.3"
          fontFamily="Inter, sans-serif"
          fontSize="9"
          fontWeight="600"
          fill="#AEB6CE"
          textAnchor="middle"
        >
          B
        </text>
        <circle cx="326" cy="422" r="11" fill="#fff" stroke="#AEB6CE" strokeWidth="1.6" />
        <text
          x="326"
          y="425.3"
          fontFamily="Inter, sans-serif"
          fontSize="9"
          fontWeight="600"
          fill="#AEB6CE"
          textAnchor="middle"
        >
          C
        </text>
        <circle cx="366" cy="422" r="11" fill="#fff" stroke="#AEB6CE" strokeWidth="1.6" />
        <text
          x="366"
          y="425.3"
          fontFamily="Inter, sans-serif"
          fontSize="9"
          fontWeight="600"
          fill="#AEB6CE"
          textAnchor="middle"
        >
          D
        </text>
        <text
          x="216"
          y="458"
          fontFamily="Inter, sans-serif"
          fontSize="11"
          fontWeight="600"
          fill="#8B93AD"
          textAnchor="end"
        >
          8
        </text>
        <circle cx="246" cy="454" r="11" fill="#fff" stroke="#AEB6CE" strokeWidth="1.6" />
        <text
          x="246"
          y="457.3"
          fontFamily="Inter, sans-serif"
          fontSize="9"
          fontWeight="600"
          fill="#AEB6CE"
          textAnchor="middle"
        >
          A
        </text>
        <circle cx="286" cy="454" r="11" fill="#fff" stroke="#AEB6CE" strokeWidth="1.6" />
        <text
          x="286"
          y="457.3"
          fontFamily="Inter, sans-serif"
          fontSize="9"
          fontWeight="600"
          fill="#AEB6CE"
          textAnchor="middle"
        >
          B
        </text>
        <circle cx="326" cy="454" r="11" fill="#fff" stroke="#AEB6CE" strokeWidth="1.6" />
        <text
          x="326"
          y="457.3"
          fontFamily="Inter, sans-serif"
          fontSize="9"
          fontWeight="600"
          fill="#AEB6CE"
          textAnchor="middle"
        >
          C
        </text>
        <circle cx="366" cy="454" r="11" fill="#fff" stroke="#AEB6CE" strokeWidth="1.6" />
        <text
          x="366"
          y="457.3"
          fontFamily="Inter, sans-serif"
          fontSize="9"
          fontWeight="600"
          fill="#AEB6CE"
          textAnchor="middle"
        >
          D
        </text>
        <text
          x="216"
          y="490"
          fontFamily="Inter, sans-serif"
          fontSize="11"
          fontWeight="600"
          fill="#8B93AD"
          textAnchor="end"
        >
          9
        </text>
        <circle cx="246" cy="486" r="11" fill="#fff" stroke="#AEB6CE" strokeWidth="1.6" />
        <text
          x="246"
          y="489.3"
          fontFamily="Inter, sans-serif"
          fontSize="9"
          fontWeight="600"
          fill="#AEB6CE"
          textAnchor="middle"
        >
          A
        </text>
        <circle cx="286" cy="486" r="11" fill="#fff" stroke="#AEB6CE" strokeWidth="1.6" />
        <text
          x="286"
          y="489.3"
          fontFamily="Inter, sans-serif"
          fontSize="9"
          fontWeight="600"
          fill="#AEB6CE"
          textAnchor="middle"
        >
          B
        </text>
        <circle cx="326" cy="486" r="11" fill="#fff" stroke="#AEB6CE" strokeWidth="1.6" />
        <text
          x="326"
          y="489.3"
          fontFamily="Inter, sans-serif"
          fontSize="9"
          fontWeight="600"
          fill="#AEB6CE"
          textAnchor="middle"
        >
          C
        </text>
        <circle cx="366" cy="486" r="11" fill="#fff" stroke="#AEB6CE" strokeWidth="1.6" />
        <text
          x="366"
          y="489.3"
          fontFamily="Inter, sans-serif"
          fontSize="9"
          fontWeight="600"
          fill="#AEB6CE"
          textAnchor="middle"
        >
          D
        </text>
        <text
          x="216"
          y="522"
          fontFamily="Inter, sans-serif"
          fontSize="11"
          fontWeight="600"
          fill="#8B93AD"
          textAnchor="end"
        >
          10
        </text>
        <circle cx="246" cy="518" r="11" fill="#fff" stroke="#AEB6CE" strokeWidth="1.6" />
        <text
          x="246"
          y="521.3"
          fontFamily="Inter, sans-serif"
          fontSize="9"
          fontWeight="600"
          fill="#AEB6CE"
          textAnchor="middle"
        >
          A
        </text>
        <circle cx="286" cy="518" r="11" fill="#fff" stroke="#AEB6CE" strokeWidth="1.6" />
        <text
          x="286"
          y="521.3"
          fontFamily="Inter, sans-serif"
          fontSize="9"
          fontWeight="600"
          fill="#AEB6CE"
          textAnchor="middle"
        >
          B
        </text>
        <circle cx="326" cy="518" r="11" fill="#fff" stroke="#AEB6CE" strokeWidth="1.6" />
        <text
          x="326"
          y="521.3"
          fontFamily="Inter, sans-serif"
          fontSize="9"
          fontWeight="600"
          fill="#AEB6CE"
          textAnchor="middle"
        >
          C
        </text>
        <circle cx="366" cy="518" r="11" fill="#fff" stroke="#AEB6CE" strokeWidth="1.6" />
        <text
          x="366"
          y="521.3"
          fontFamily="Inter, sans-serif"
          fontSize="9"
          fontWeight="600"
          fill="#AEB6CE"
          textAnchor="middle"
        >
          D
        </text>
      </g>
      <g transform="translate(367.5 374.8) rotate(33)">
        <g className="sg-pencil">
          <polygon points="0,0 -36,11 0,22" fill="#F6D7BE" />
          <polygon points="-23,7 -36,11 -23,15" fill="#1A2950" />
          <rect x="0" y="0" width="215" height="22" fill="#EF4535" />
          <rect x="0" y="0" width="215" height="7" fill="#F26A5C" />
          <rect x="0" y="15" width="215" height="7" fill="#D93A2B" />
          <rect x="215" y="0" width="24" height="22" fill="#D9DCE8" />
          <rect x="221" y="0" width="3" height="22" fill="#AEB6CE" />
          <rect x="230" y="0" width="3" height="22" fill="#AEB6CE" />
          <rect x="239" y="0" width="26" height="22" rx="5" fill="#FFB199" />
        </g>
      </g>
      <g transform="translate(540 126)">
        <rect x="-11" y="-84" width="22" height="18" rx="3" fill="#D9DCE8" />
        <rect x="-5" y="-70" width="10" height="8" fill="#D9DCE8" />
        <rect x="42" y="-54" width="14" height="10" rx="2" fill="#D9DCE8" transform="rotate(45 49 -49)" />
        <circle r="66" fill="#fff" />
        <circle r="55" fill="none" stroke="#E8EAF2" strokeWidth="2" />
        <line
          x1="0.0"
          y1="-44.0"
          x2="0.0"
          y2="-54.0"
          stroke="#1A2950"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <line
          x1="24.0"
          y1="-41.6"
          x2="27.0"
          y2="-46.8"
          stroke="#1A2950"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <line
          x1="41.6"
          y1="-24.0"
          x2="46.8"
          y2="-27.0"
          stroke="#1A2950"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <line
          x1="44.0"
          y1="-0.0"
          x2="54.0"
          y2="-0.0"
          stroke="#1A2950"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <line
          x1="41.6"
          y1="24.0"
          x2="46.8"
          y2="27.0"
          stroke="#1A2950"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <line
          x1="24.0"
          y1="41.6"
          x2="27.0"
          y2="46.8"
          stroke="#1A2950"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <line x1="0.0" y1="44.0" x2="0.0" y2="54.0" stroke="#1A2950" strokeWidth="3" strokeLinecap="round" />
        <line
          x1="-24.0"
          y1="41.6"
          x2="-27.0"
          y2="46.8"
          stroke="#1A2950"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <line
          x1="-41.6"
          y1="24.0"
          x2="-46.8"
          y2="27.0"
          stroke="#1A2950"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <line
          x1="-44.0"
          y1="0.0"
          x2="-54.0"
          y2="0.0"
          stroke="#1A2950"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <line
          x1="-41.6"
          y1="-24.0"
          x2="-46.8"
          y2="-27.0"
          stroke="#1A2950"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <line
          x1="-24.0"
          y1="-41.6"
          x2="-27.0"
          y2="-46.8"
          stroke="#1A2950"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <line x1="0" y1="0" x2="0" y2="-34" stroke="#1A2950" strokeWidth="5" strokeLinecap="round" />
        <line x1="0" y1="0" x2="30" y2="26" stroke="#EF4535" strokeWidth="3" strokeLinecap="round" />
        <circle r="6" fill="#EF4535" />
      </g>
      <g transform="rotate(14 560 640)">
        <rect x="520" y="620" width="84" height="40" rx="7" fill="#FFB199" />
        <rect x="520" y="620" width="34" height="40" rx="7" fill="#fff" />
        <rect x="540" y="620" width="14" height="40" fill="#fff" />
      </g>
    </svg>
  );
}
