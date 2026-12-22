import React, { useEffect, useMemo, useState } from 'react';
import loadingBgDesktopWebp from '../assets/images/loading_bg_desktop.webp';
import loadingBgMobileWebp from '../assets/images/loading_bg_mobile.webp';
import { SHOP_LOCATIONS } from '../game/rules';
import type { BiomeType, CharacterId } from '../game/types';

interface LoadingScreenProps {
  visible: boolean;
  fadingOut: boolean;
  progress: number;
  stageLabel: string;
  selectedCharacter: CharacterId;
  selectedLocation: BiomeType;
}

const LOADING_TIPS = [
  'China unlocks higher dragon jumps and rideable pagoda rooftops.',
  'India multiplies bazaar coin trails and widens your pickup aura.',
  'America boosts canyon speed with gentle desert crosswinds.',
  'Double-tap anywhere when nitro is full to trigger Turbo Boost.',
  'Collect Golden Wings to glide high and Thunder Bolts for 2x coins.',
];

const TRACK_COINS = [28, 52, 76];

const RunningBunnySvg: React.FC = () => (
  <svg
    viewBox="0 0 188 144"
    className="h-[100px] w-[132px] sm:h-[124px] sm:w-[162px] drop-shadow-[0_10px_14px_rgba(6,20,38,0.52)] overflow-visible"
    aria-hidden="true"
  >
    <defs>
      {/* Fur shading gradients */}
      <radialGradient id="ksFurHead" cx="62%" cy="32%" r="68%">
        <stop offset="0%" stopColor="#ffffff" />
        <stop offset="56%" stopColor="#f4f7fb" />
        <stop offset="86%" stopColor="#d7e1ef" />
        <stop offset="100%" stopColor="#becce0" />
      </radialGradient>
      <radialGradient id="ksFurBody" cx="58%" cy="30%" r="72%">
        <stop offset="0%" stopColor="#ffffff" />
        <stop offset="54%" stopColor="#f1f5f9" />
        <stop offset="84%" stopColor="#d2ddec" />
        <stop offset="100%" stopColor="#b8c7dc" />
      </radialGradient>
      <linearGradient id="ksFurBack" x1="20%" y1="0%" x2="80%" y2="100%">
        <stop offset="0%" stopColor="#edf2f8" />
        <stop offset="65%" stopColor="#cfdbe9" />
        <stop offset="100%" stopColor="#b0c0d6" />
      </linearGradient>
      <radialGradient id="ksFurTail" cx="62%" cy="28%" r="70%">
        <stop offset="0%" stopColor="#ffffff" />
        <stop offset="60%" stopColor="#edf2f8" />
        <stop offset="100%" stopColor="#c5d2e4" />
      </radialGradient>
      <linearGradient id="ksWarmRim" x1="100%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="#fef3c7" stopOpacity="0.95" />
        <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
      </linearGradient>

      {/* Ear inner coral gradients */}
      <linearGradient id="ksEarInnerFront" x1="30%" y1="0%" x2="70%" y2="100%">
        <stop offset="0%" stopColor="#fecdd3" />
        <stop offset="52%" stopColor="#fb7185" />
        <stop offset="100%" stopColor="#e11d48" />
      </linearGradient>
      <linearGradient id="ksEarInnerBack" x1="30%" y1="0%" x2="70%" y2="100%">
        <stop offset="0%" stopColor="#fda4af" />
        <stop offset="100%" stopColor="#be123c" />
      </linearGradient>

      {/* Himalayan saffron scarf gradients */}
      <linearGradient id="ksScarfMain" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#fb923c" />
        <stop offset="48%" stopColor="#f97316" />
        <stop offset="100%" stopColor="#c2410c" />
      </linearGradient>
      <linearGradient id="ksScarfBack" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#ea580c" />
        <stop offset="100%" stopColor="#9a3412" />
      </linearGradient>
      <linearGradient id="ksScarfCollar" x1="10%" y1="0%" x2="90%" y2="100%">
        <stop offset="0%" stopColor="#fdba74" />
        <stop offset="38%" stopColor="#f97316" />
        <stop offset="100%" stopColor="#b45309" />
      </linearGradient>

      {/* Goggles gradients */}
      <linearGradient id="ksGoggleStrap" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stopColor="#134e4a" />
        <stop offset="55%" stopColor="#0f766e" />
        <stop offset="100%" stopColor="#115e59" />
      </linearGradient>
      <linearGradient id="ksBrassFrame" x1="10%" y1="0%" x2="90%" y2="100%">
        <stop offset="0%" stopColor="#fef08a" />
        <stop offset="45%" stopColor="#f59e0b" />
        <stop offset="100%" stopColor="#92400e" />
      </linearGradient>
      <linearGradient id="ksGoggleLens" x1="15%" y1="0%" x2="85%" y2="100%">
        <stop offset="0%" stopColor="#e0f2fe" />
        <stop offset="36%" stopColor="#38bdf8" />
        <stop offset="72%" stopColor="#0284c7" />
        <stop offset="100%" stopColor="#0c4a6e" />
      </linearGradient>

      {/* Expressive eye & cheek gradients */}
      <radialGradient id="ksEyeIris" cx="42%" cy="34%" r="72%">
        <stop offset="0%" stopColor="#4338ca" />
        <stop offset="48%" stopColor="#1e293b" />
        <stop offset="100%" stopColor="#020617" />
      </radialGradient>
      <radialGradient id="ksCheekBlush" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stopColor="#fb7185" stopOpacity="0.68" />
        <stop offset="100%" stopColor="#fb7185" stopOpacity="0" />
      </radialGradient>
      <linearGradient id="ksPawPad" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="#fecdd3" />
        <stop offset="100%" stopColor="#f43f5e" />
      </linearGradient>
      <radialGradient id="ksGoldBell" cx="35%" cy="30%" r="70%">
        <stop offset="0%" stopColor="#fefce8" />
        <stop offset="40%" stopColor="#facc15" />
        <stop offset="82%" stopColor="#d97706" />
        <stop offset="100%" stopColor="#92400e" />
      </radialGradient>
      <linearGradient id="ksSpeedGrad" x1="100%" y1="0%" x2="0%" y2="0%">
        <stop offset="0%" stopColor="#ffffff" stopOpacity="0.9" />
        <stop offset="55%" stopColor="#fde68a" stopOpacity="0.65" />
        <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
      </linearGradient>
      <radialGradient id="ksGroundShadow" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stopColor="#0f172a" stopOpacity="0.72" />
        <stop offset="70%" stopColor="#0f172a" stopOpacity="0.28" />
        <stop offset="100%" stopColor="#0f172a" stopOpacity="0" />
      </radialGradient>
    </defs>

    {/* Grounded Dynamic Shadow on top of Progress Bar */}
    <ellipse
      cx="98"
      cy="128"
      rx="40"
      ry="6.5"
      fill="url(#ksGroundShadow)"
      className="anim-bunny-shadow"
    />

    {/* Trailing Wind Speed Lines */}
    <g aria-hidden="true">
      <line
        x1="4"
        y1="62"
        x2="38"
        y2="62"
        stroke="url(#ksSpeedGrad)"
        strokeWidth="2.8"
        strokeLinecap="round"
        className="anim-speed-streak"
      />
      <line
        x1="10"
        y1="96"
        x2="50"
        y2="96"
        stroke="url(#ksSpeedGrad)"
        strokeWidth="3"
        strokeLinecap="round"
        className="anim-speed-streak"
        style={{ animationDelay: '0.18s' }}
      />
      <line
        x1="22"
        y1="114"
        x2="56"
        y2="114"
        stroke="url(#ksSpeedGrad)"
        strokeWidth="2.2"
        strokeLinecap="round"
        className="anim-speed-streak"
        style={{ animationDelay: '0.35s' }}
      />
    </g>

    {/* Animated Running Bunny Character */}
    <g className="anim-bunny-hop">
      {/* Secondary Under-Scarf Ribbon (tapered soft silk fold) */}
      <g className="anim-bunny-scarf-back" style={{ transformOrigin: '82px 79px' }}>
        <path
          d="M84 79 C66 84, 52 80, 34 86 C26 89, 20 89, 15 86 L19 94 C26 97, 36 96, 48 92 C63 87, 74 89, 86 84 Z"
          fill="url(#ksScarfBack)"
          stroke="#182033"
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        <path d="M23 93 L21 86" stroke="#fde047" strokeWidth="1.9" strokeLinecap="round" opacity="0.88" />
        {/* Under tassels */}
        <path d="M16 88 L9 89 M17 91 L10 95" stroke="#182033" strokeWidth="3" strokeLinecap="round" />
        <path d="M16 88 L9 89 M17 91 L10 95" stroke="#f59e0b" strokeWidth="1.6" strokeLinecap="round" />
      </g>

      {/* Primary Fluttering Himalayan Scarf Tail (billowing S-wave cloth with Dhaka weave & tassels) */}
      <g className="anim-bunny-scarf" style={{ transformOrigin: '82px 75px' }}>
        <path
          d="M83 72 C68 64, 50 72, 34 64 C24 59, 17 58, 12 61 L16 69 L11 76 C20 80, 29 79, 41 78 C57 77, 68 81, 83 78 Z"
          fill="url(#ksScarfMain)"
          stroke="#182033"
          strokeWidth="2.6"
          strokeLinejoin="round"
        />
        {/* Flowing silk crease shadow */}
        <path
          d="M77 75.5 C61 74, 48 75, 34 71 C26 68.5, 20 69, 16 69"
          fill="none"
          stroke="#9a3412"
          strokeWidth="1.5"
          strokeLinecap="round"
          opacity="0.58"
        />
        {/* Golden stitched top trim */}
        <path
          d="M78 72.5 C65 66.5, 49 73, 35 66 C26 62, 19 61, 14.5 62.8"
          fill="none"
          stroke="#fef08a"
          strokeWidth="1.7"
          strokeLinecap="round"
          opacity="0.9"
        />
        {/* Crimson woven stripe */}
        <path
          d="M27 62 L24 77.5"
          stroke="#dc2626"
          strokeWidth="4.6"
          strokeLinecap="butt"
          opacity="0.86"
        />
        {/* Nepali Dhaka diamond weave motifs following cloth wave */}
        <polygon points="44,68.5 48.5,72.5 44,76.5 39.5,72.5" fill="#fef08a" stroke="#7c2d12" strokeWidth="1" />
        <polygon points="44,70.7 45.8,72.5 44,74.3 42.2,72.5" fill="#dc2626" />
        <polygon points="60,69.5 64,73.2 60,76.9 56,73.2" fill="#fef08a" stroke="#7c2d12" strokeWidth="1" />
        <polygon points="60,71.5 61.5,73.2 60,74.9 58.5,73.2" fill="#0f766e" />
        <polygon points="25.5,66.2 29,69.8 25.5,73.4 22,69.8" fill="#fef08a" stroke="#7c2d12" strokeWidth="0.9" />
        {/* Articulated Fringe Tassels */}
        <path
          d="M12 61.5 L3 59 M14 66 L5 66 M14 71 L5 72 M11.5 75.5 L4 80"
          stroke="#182033"
          strokeWidth="3.2"
          strokeLinecap="round"
        />
        <path
          d="M12 61.5 L3 59 M14 66 L5 66 M14 71 L5 72 M11.5 75.5 L4 80"
          stroke="#fde047"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      </g>

      {/* Fluffy Multi-Puff Cottontail */}
      <g className="anim-bunny-tail" style={{ transformOrigin: '60px 92px' }}>
        <path
          d="M58 84 C52 80, 44 83, 44 90 C40 93, 42 101, 49 102 C53 106, 62 104, 65 98 C68 92, 65 85, 58 84 Z"
          fill="url(#ksFurTail)"
          stroke="#182033"
          strokeWidth="2.9"
          strokeLinejoin="round"
        />
        <path
          d="M49 87 Q53 84 58 87"
          fill="none"
          stroke="#ffffff"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <path
          d="M49 99 Q55 101 60 97"
          fill="none"
          stroke="#b8c7dc"
          strokeWidth="2.1"
          strokeLinecap="round"
        />
      </g>

      {/* Far Back Hind Leg (cool shaded kick-back stride) */}
      <g className="anim-paw-back" style={{ transformOrigin: '75px 96px' }}>
        <path
          d="M78 89 C69 92, 60 98, 53 105 C45 107, 38 110, 39 116 C40 121, 49 122, 58 118 C67 114, 77 108, 84 99 Z"
          fill="url(#ksFurBack)"
          stroke="#182033"
          strokeWidth="2.9"
          strokeLinejoin="round"
        />
        {/* Articulated toes */}
        <path d="M44 114 Q47 113 48 117 M47 118 Q50 116 51 119" fill="none" stroke="#182033" strokeWidth="1.4" strokeLinecap="round" />
        {/* Pink sole paw pads peeking on kickback */}
        <ellipse cx="45" cy="115.5" rx="3.4" ry="2" transform="rotate(-18 45 115.5)" fill="url(#ksPawPad)" opacity="0.88" />
        <circle cx="42" cy="111.5" r="1.25" fill="#fb7185" opacity="0.85" />
        <circle cx="45.2" cy="110.2" r="1.2" fill="#fb7185" opacity="0.85" />
      </g>

      {/* Far Front Arm (swinging forward behind body) */}
      <g className="anim-arm-back" style={{ transformOrigin: '108px 82px' }}>
        <path
          d="M106 78 C117 79, 129 84, 134 90 C138 94, 136 100, 130 101 C124 102, 118 97, 111 91 C106 88, 102 84, 106 78 Z"
          fill="url(#ksFurBack)"
          stroke="#182033"
          strokeWidth="2.9"
          strokeLinejoin="round"
        />
        <path d="M132 94 Q129 96 127 98 M134 97 Q131 99 129 100" fill="none" stroke="#182033" strokeWidth="1.4" strokeLinecap="round" />
      </g>

      {/* Sculpted Athletic Bunny Torso */}
      <path
        d="M59 86 C60 72, 75 65, 96 68 C111 70, 119 80, 116 93 C112 106, 95 112, 76 108 C62 105, 57 96, 59 86 Z"
        fill="url(#ksFurBody)"
        stroke="#182033"
        strokeWidth="3.2"
        strokeLinejoin="round"
      />
      {/* Warm cream belly highlight */}
      <path
        d="M78 104 C92 107, 107 102, 112 91 C105 97, 92 99, 78 96 Z"
        fill="#e2e8f0"
        opacity="0.72"
      />
      <ellipse
        cx="97"
        cy="95"
        rx="13.5"
        ry="7.5"
        transform="rotate(-14 97 95)"
        fill="#ffffff"
        opacity="0.85"
      />
      {/* Subtle fur tufts on hip & back */}
      <path
        d="M62 82 L58 80 L61 85"
        fill="#f1f5f9"
        stroke="#182033"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      {/* Warm sunrise rim light along spine */}
      <path
        d="M67 74 C79 68, 95 69, 107 74"
        fill="none"
        stroke="url(#ksWarmRim)"
        strokeWidth="3"
        strokeLinecap="round"
      />

      {/* Fluffy Layered Chest Ruff */}
      <path
        d="M107 75 C115 76, 120 82, 117 89 C121 90, 120 96, 114 97 C110 100, 103 98, 101 93 Z"
        fill="#ffffff"
        stroke="#182033"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />

      {/* Back Long Floppy Ear (pinned to skull socket) */}
      <g className="anim-bunny-ear-delay" style={{ transformOrigin: '92px 39px' }}>
        <path
          d="M92 40 C81 20, 62 7, 50 9 C42 11, 41 21, 51 32 C61 42, 77 47, 90 45 Z"
          fill="url(#ksFurBack)"
          stroke="#182033"
          strokeWidth="3"
          strokeLinejoin="round"
        />
        <path
          d="M84 40 C75 26, 61 16, 53 16 C48 17, 49 24, 57 32 C65 39, 76 42, 83 41 Z"
          fill="url(#ksEarInnerBack)"
          opacity="0.88"
        />
        {/* Inner fold shadow line */}
        <path
          d="M78 39 C70 30, 61 23, 55 21"
          fill="none"
          stroke="#9f1239"
          strokeWidth="1.4"
          strokeLinecap="round"
          opacity="0.45"
        />
      </g>

      {/* Sculpted Expressive Bunny Head with Cheek Fluff */}
      <path
        d="M83 56 C80 39, 93 26, 112 27 C131 28, 144 40, 145 55 C146 66, 136 74, 122 75 C106 76, 94 74, 86 68 C81 66, 79 62, 83 59 L79 56 Z"
        fill="url(#ksFurHead)"
        stroke="#182033"
        strokeWidth="3.2"
        strokeLinejoin="round"
      />
      {/* Soft cheek contour highlight (seamless, no stray line) */}
      <ellipse cx="96" cy="60" rx="8" ry="5" fill="#ffffff" opacity="0.6" />
      {/* Warm sunrise forehead rim */}
      <path
        d="M111 30 C124 30, 135 36, 140 44"
        fill="none"
        stroke="url(#ksWarmRim)"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      {/* Cute forelock tuft poking between ears & goggles */}
      <path
        d="M110 29 C113 21, 118 20, 119 27 C122 23, 127 25, 124 31"
        fill="#ffffff"
        stroke="#182033"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Himalayan Aviator Snow Goggles on Forehead */}
      <g>
        {/* Teal woven strap wrapping around skull */}
        <path
          d="M83 45 Q102 36 135 38 Q138 41 136 45 Q103 43 82 52 Z"
          fill="url(#ksGoggleStrap)"
          stroke="#182033"
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        <path d="M90 45 L92 49 M98 42.5 L99.5 46.5 M106 41 L107 45" stroke="#5eead4" strokeWidth="1.5" strokeLinecap="round" opacity="0.7" />
        {/* Brass bridge connector */}
        <path d="M124 37 L131 38" stroke="#f59e0b" strokeWidth="4.2" strokeLinecap="round" />
        {/* Near side goggle lens (larger 3/4 view) */}
        <g transform="rotate(-11 116 39)">
          <rect
            x="103"
            y="29"
            width="24"
            height="17"
            rx="8.2"
            fill="url(#ksBrassFrame)"
            stroke="#182033"
            strokeWidth="2.4"
          />
          <rect
            x="106.5"
            y="32"
            width="17"
            height="11"
            rx="5.5"
            fill="url(#ksGoggleLens)"
            stroke="#1e293b"
            strokeWidth="1.5"
          />
          {/* Crisp sky-sunrise reflection streak */}
          <path d="M109 39 L115 33.5 L118 33.5 L112 39 Z" fill="#ffffff" opacity="0.88" />
          <path d="M115.5 40 L120.5 34.5" stroke="#fef08a" strokeWidth="1.4" strokeLinecap="round" opacity="0.8" />
        </g>
        {/* Far side goggle lens (foreshortened perspective) */}
        <g transform="rotate(6 136 42)">
          <rect
            x="128"
            y="33"
            width="15"
            height="15"
            rx="7"
            fill="url(#ksBrassFrame)"
            stroke="#182033"
            strokeWidth="2.3"
          />
          <rect
            x="130.8"
            y="35.6"
            width="9.5"
            height="9.8"
            rx="4.6"
            fill="url(#ksGoggleLens)"
            stroke="#1e293b"
            strokeWidth="1.3"
          />
          <path d="M132.5 41.5 L137 36.8" stroke="#ffffff" strokeWidth="1.9" strokeLinecap="round" opacity="0.85" />
        </g>
      </g>

      {/* Front Long Floppy Ear (pinned to skull socket) */}
      <g className="anim-bunny-ear" style={{ transformOrigin: '99px 39px' }}>
        <path
          d="M101 38 C91 16, 73 2, 58 4 C49 6, 48 16, 59 29 C70 40, 86 46, 100 44 Z"
          fill="url(#ksFurHead)"
          stroke="#182033"
          strokeWidth="3.1"
          strokeLinejoin="round"
        />
        {/* Coral pink inner ear */}
        <path
          d="M93 38 C85 22, 70 11, 61 12 C56 13, 57 21, 66 30 C74 37, 84 41, 92 40 Z"
          fill="url(#ksEarInnerFront)"
        />
        {/* Delicate inner ridge shadow */}
        <path
          d="M86 37 C79 27, 69 19, 63 17"
          fill="none"
          stroke="#be123c"
          strokeWidth="1.5"
          strokeLinecap="round"
          opacity="0.45"
        />
        {/* Warm rim highlight on top ear edge */}
        <path
          d="M96 31 C88 16, 74 6, 63 7"
          fill="none"
          stroke="url(#ksWarmRim)"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        {/* Fluffy ear base tuft */}
        <path d="M97 38 C99 35 103 36 102 41" fill="#ffffff" stroke="#182033" strokeWidth="1.7" strokeLinecap="round" />
      </g>

      {/* Wrapped Himalayan Scarf Collar around Neck */}
      <g>
        <path
          d="M80 68 C97 78, 121 78, 134 67 C138 72, 136 80, 129 83 C114 90, 91 88, 78 78 Z"
          fill="url(#ksScarfCollar)"
          stroke="#182033"
          strokeWidth="3"
          strokeLinejoin="round"
        />
        {/* Folded cloth pleat curves */}
        <path
          d="M86 76 Q107 84 128 75"
          fill="none"
          stroke="#9a3412"
          strokeWidth="1.7"
          strokeLinecap="round"
          opacity="0.65"
        />
        {/* Golden stitched pattern along collar */}
        <path
          d="M89 72.5 Q107 79.5 125 71.5"
          fill="none"
          stroke="#fef08a"
          strokeWidth="2"
          strokeDasharray="4 4"
          strokeLinecap="round"
        />
        <polygon points="103,77 107,81 103,85 99,81" fill="#fef08a" stroke="#7c2d12" strokeWidth="1.1" />
        <polygon points="116,76.5 119.5,80 116,83.5 112.5,80" fill="#fef08a" stroke="#7c2d12" strokeWidth="1.1" />

        {/* Gleaming Golden Nepali Bell Charm on Collar */}
        <circle cx="122" cy="84" r="6.5" fill="url(#ksGoldBell)" stroke="#182033" strokeWidth="2.2" />
        <path d="M117.5 84.5 Q122 86.5 126.5 84.5" fill="none" stroke="#78350f" strokeWidth="1.6" strokeLinecap="round" />
        <circle cx="122" cy="87.2" r="1.4" fill="#451a03" />
        <ellipse cx="120" cy="81.2" rx="2.1" ry="1.2" transform="rotate(-25 120 81.2)" fill="#ffffff" opacity="0.9" />
      </g>

      {/* Expressive Face: Eyebrow, Hero Glossy Eye, Rosy Cheek, Nose, Smile, Whiskers */}
      <g>
        {/* Determined happy brow */}
        <path
          d="M118 47.5 Q124 44.5 130.5 47"
          fill="none"
          stroke="#334155"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        {/* Large expressive hero eye */}
        <ellipse cx="124.5" cy="54.5" rx="6.2" ry="7.4" fill="#ffffff" stroke="#182033" strokeWidth="2" />
        <ellipse cx="125.6" cy="55" rx="5.2" ry="6.2" fill="url(#ksEyeIris)" />
        {/* Deep sapphire lower-iris glow */}
        <path
          d="M122.4 58.2 Q125.8 60.8 128.8 57.6"
          fill="none"
          stroke="#60a5fa"
          strokeWidth="2"
          strokeLinecap="round"
          opacity="0.82"
        />
        {/* Glossy pupil + double catchlights */}
        <circle cx="126.2" cy="54.4" r="2.3" fill="#020617" />
        <circle cx="123.6" cy="51.6" r="2.2" fill="#ffffff" />
        <circle cx="128" cy="57.4" r="1.05" fill="#ffffff" opacity="0.95" />
        {/* Upper eyelash flick */}
        <path
          d="M118.4 51.8 C121 46.8, 127.6 46.2, 130.8 50.6 C131.6 50.1, 132.4 49.4, 132.8 48.6"
          fill="none"
          stroke="#182033"
          strokeWidth="2.4"
          strokeLinecap="round"
        />

        {/* Rosy blushed cheek */}
        <ellipse cx="114.5" cy="62.5" rx="6.8" ry="4" fill="url(#ksCheekBlush)" />
        <line x1="112" y1="61.5" x2="110.8" y2="63.5" stroke="#e11d48" strokeWidth="1.2" strokeLinecap="round" opacity="0.6" />
        <line x1="115.2" y1="61.5" x2="114" y2="63.5" stroke="#e11d48" strokeWidth="1.2" strokeLinecap="round" opacity="0.6" />

        {/* Cute pink Y-nose with glossy dot */}
        <path
          d="M139.2 55.2 C141.6 53.8, 144.6 54.6, 144.5 56.8 C144.4 58.7, 142.2 60, 140.4 59.6 C138.8 59.2, 137.8 56.5, 139.2 55.2 Z"
          fill="#fb7185"
          stroke="#182033"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <circle cx="141.8" cy="56.1" r="1.05" fill="#fff1f2" />

        {/* Joyful bunny mouth & tiny tongue peek */}
        <path
          d="M141.2 59.6 Q140 62.6 137.4 63.2 Q134 64 130.8 61.6"
          fill="none"
          stroke="#182033"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <path
          d="M131.8 62.5 C132.4 67.2, 138.2 68.1, 139.4 63 C137 64, 134 64, 131.8 62.5 Z"
          fill="#fb7185"
          stroke="#182033"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />

        {/* Delicate tapered whiskers */}
        <line x1="133" y1="59.4" x2="152" y2="57.2" stroke="#334155" strokeWidth="1.4" strokeLinecap="round" />
        <line x1="133.5" y1="61.5" x2="153.5" y2="62.2" stroke="#334155" strokeWidth="1.4" strokeLinecap="round" />
        <line x1="132" y1="63.6" x2="149.5" y2="66.8" stroke="#334155" strokeWidth="1.3" strokeLinecap="round" opacity="0.88" />
      </g>

      {/* Foreground Powerful Running Hind Leg (plush rounded thigh + horizontal spring foot) */}
      <g className="anim-paw-front" style={{ transformOrigin: '78px 94px' }}>
        <path
          d="M68 88 C67 78, 82 76, 89 85 C94 92, 92 103, 84 108 C91 111, 99 113, 105 117 C108 121, 104 126, 95 125 C85 124, 75 118, 69 109 C64 101, 64 93, 68 88 Z"
          fill="url(#ksFurBody)"
          stroke="#182033"
          strokeWidth="3"
          strokeLinejoin="round"
        />
        {/* Plush thigh highlight arc */}
        <path d="M72 86 C77 81, 84 82, 87 88" fill="none" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" />
        {/* Articulated toes */}
        <path d="M98 117 Q98 121 98 124 M102 118 Q102 121 101 124" fill="none" stroke="#182033" strokeWidth="1.5" strokeLinecap="round" />
        <ellipse cx="99" cy="122" rx="3.3" ry="1.7" transform="rotate(-8 99 122)" fill="url(#ksPawPad)" opacity="0.72" />
      </g>

      {/* Foreground Front Arm/Paw (swings dynamically forward) */}
      <g className="anim-arm-front" style={{ transformOrigin: '104px 86px' }}>
        <path
          d="M100 84 C109 86, 120 92, 126 99 C131 104, 127 110, 120 109 C114 108, 108 102, 100 96 C96 93, 95 86, 100 84 Z"
          fill="url(#ksFurHead)"
          stroke="#182033"
          strokeWidth="3"
          strokeLinejoin="round"
        />
        {/* Cute sculpted toes */}
        <path d="M124 102 Q122 105 122 108 M127 103 Q125 106 125 108" fill="none" stroke="#182033" strokeWidth="1.5" strokeLinecap="round" />
        <ellipse cx="122.5" cy="105" rx="2.6" ry="1.5" transform="rotate(-20 122.5 105)" fill="url(#ksPawPad)" opacity="0.65" />
        <path d="M105 88 Q114 91 120 96" fill="none" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" opacity="0.9" />
      </g>

      {/* Joyful Hero Sparkles around the Runner */}
      <path
        d="M156 31 L158.8 36.6 L164.5 39.2 L158.8 41.8 L156 47.4 L153.2 41.8 L147.5 39.2 L153.2 36.6 Z"
        fill="#fde047"
        stroke="#182033"
        strokeWidth="1.6"
        strokeLinejoin="round"
        className="anim-ks-twinkle"
      />
      <path
        d="M148 18 L149.8 21.5 L153.4 23.2 L149.8 24.9 L148 28.4 L146.2 24.9 L142.6 23.2 L146.2 21.5 Z"
        fill="#ffffff"
        stroke="#182033"
        strokeWidth="1.2"
        strokeLinejoin="round"
        className="anim-ks-twinkle"
        style={{ animationDelay: '0.55s' }}
      />
      <path
        d="M36 40 L37.6 43.2 L40.8 44.8 L37.6 46.4 L36 49.6 L34.4 46.4 L31.2 44.8 L34.4 43.2 Z"
        fill="#fef08a"
        stroke="#182033"
        strokeWidth="1.1"
        strokeLinejoin="round"
        className="anim-ks-twinkle"
        style={{ animationDelay: '0.9s' }}
      />
    </g>
  </svg>
);

export const LoadingScreen: React.FC<LoadingScreenProps> = ({
  visible,
  fadingOut,
  progress,
  stageLabel,
  selectedLocation,
}) => {
  const [tipIndex, setTipIndex] = useState(0);

  useEffect(() => {
    if (!visible) return;
    const id = window.setInterval(() => {
      setTipIndex((i) => (i + 1) % LOADING_TIPS.length);
    }, 2600);
    return () => window.clearInterval(id);
  }, [visible]);

  const clamped = Math.max(0, Math.min(100, Math.round(progress)));
  const routes = useMemo(
    () =>
      SHOP_LOCATIONS.map((loc) => ({
        id: loc.id,
        label: loc.id === 'city' ? 'Metro' : loc.country,
        active: loc.id === selectedLocation,
      })),
    [selectedLocation]
  );

  if (!visible) return null;

  return (
    <div
      data-testid="loading-screen"
      role="status"
      aria-live="polite"
      aria-label={`Loading Kharayo Surf: ${clamped}%`}
      className={`fixed inset-0 z-50 flex flex-col items-center justify-between overflow-hidden px-5 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1.25rem,env(safe-area-inset-bottom))] bg-[#0a2f52] transition-opacity duration-500 motion-reduce:transition-none ${
        fadingOut ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      {/* Full-Bleed Illustrated Pokhara Sunrise Background */}
      <picture aria-hidden="true" className="pointer-events-none absolute inset-0 block h-full w-full">
        <source media="(min-width: 640px)" srcSet={loadingBgDesktopWebp} type="image/webp" />
        <source srcSet={loadingBgMobileWebp} type="image/webp" />
        <img
          src={loadingBgDesktopWebp}
          alt=""
          decoding="sync"
          fetchPriority="high"
          className="h-full w-full object-cover object-center select-none"
        />
      </picture>

      {/* Soft Atmospheric Gradient Scrims so Logo, Running Bunny & Tips Stay Razor-Sharp */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'linear-gradient(180deg, rgba(6,24,44,0.48) 0%, rgba(7,28,50,0.22) 38%, rgba(6,24,44,0.34) 68%, rgba(5,18,34,0.68) 100%)',
        }}
      />

      {/* Top Nepali Prayer Flags */}
      <div className="relative z-10 flex w-full justify-center pointer-events-none">
        <svg
          viewBox="0 0 360 32"
          className="w-[248px] sm:w-[360px] h-auto drop-shadow-[0_4px_8px_rgba(15,23,42,0.45)]"
          aria-hidden="true"
        >
          <path d="M4 4 Q180 20 356 4" fill="none" stroke="#1e293b" strokeWidth="2.4" />
          {[
            { x: 24, y: 7, c: '#2563eb', d: '0s' },
            { x: 60, y: 11, c: '#f8fafc', d: '0.2s' },
            { x: 96, y: 13.5, c: '#dc2626', d: '0.4s' },
            { x: 132, y: 15, c: '#16a34a', d: '0.15s' },
            { x: 168, y: 15.5, c: '#facc15', d: '0.35s' },
            { x: 204, y: 15, c: '#2563eb', d: '0.5s' },
            { x: 240, y: 13.5, c: '#f8fafc', d: '0.1s' },
            { x: 276, y: 11, c: '#dc2626', d: '0.3s' },
            { x: 312, y: 7, c: '#16a34a', d: '0.45s' },
          ].map((f, i) => (
            <rect
              key={i}
              x={f.x}
              y={f.y}
              width="20"
              height="14"
              rx="2.5"
              fill={f.c}
              stroke="#0f172a"
              strokeWidth="1.4"
              className="anim-ks-flag motion-reduce:animate-none"
              style={{ animationDelay: f.d }}
            />
          ))}
        </svg>
      </div>

      {/* Main Center Stage: Title + Running Bunny Progress Track */}
      <div className="relative z-10 -mt-8 sm:-mt-6 flex w-full max-w-xl flex-col items-center text-center">
        <h1 className="font-display text-4xl sm:text-6xl font-extrabold tracking-tight leading-none text-amber-300 hud-stroke">
          KHARAYO SURF
        </h1>
        <p className="mt-1.5 font-display text-xs sm:text-sm font-extrabold uppercase tracking-[0.3em] text-white hud-stroke-sm">
          World Tour
        </p>

        {/* Clean Unboxed 5-Country Strip */}
        <div className="mt-3 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-xs font-extrabold tracking-wide">
          {routes.map((route, idx) => (
            <React.Fragment key={route.id}>
              {idx > 0 && (
                <span aria-hidden="true" className="text-white/65">
                  ·
                </span>
              )}
              <span className={route.active ? 'text-amber-200 hud-stroke-sm' : 'text-white/95 hud-stroke-sm'}>
                {route.label}
              </span>
            </React.Fragment>
          ))}
        </div>

        {/* Running Bunny Track Stage */}
        <div className="mt-28 sm:mt-36 w-full max-w-[330px] sm:max-w-[500px]">
          <div className="relative h-6 w-full">
            {/* Collectible Golden Coins along the track ahead of the bunny */}
            {TRACK_COINS.map((coinPct, idx) => {
              const collected = clamped >= coinPct;
              return (
                <div
                  key={coinPct}
                  aria-hidden="true"
                  className={`pointer-events-none absolute -top-9 -translate-x-1/2 transition-all duration-300 ${
                    collected ? 'scale-0 opacity-0 -translate-y-4' : 'scale-100 opacity-100'
                  }`}
                  style={{ left: `${coinPct}%` }}
                >
                  <svg
                    viewBox="0 0 24 24"
                    className="anim-coin-bob h-6 w-6 sm:h-7 sm:w-7 drop-shadow-[0_3px_4px_rgba(15,23,42,0.5)]"
                    style={{ animationDelay: `${idx * 0.22}s` }}
                  >
                    <circle cx="12" cy="12" r="9.5" fill="#fbbf24" stroke="#0f172a" strokeWidth="2.4" />
                    <circle cx="12" cy="12" r="6" fill="#fde047" />
                    <rect x="9.8" y="9.8" width="4.4" height="4.4" transform="rotate(45 12 12)" fill="#b45309" />
                  </svg>
                </div>
              );
            })}

            {/* Finish Flag at 100% */}
            <div aria-hidden="true" className="pointer-events-none absolute -top-11 right-0 translate-x-1/4">
              <svg viewBox="0 0 28 40" className="h-10 w-7 drop-shadow-[0_3px_5px_rgba(15,23,42,0.55)]">
                <line x1="6" y1="4" x2="6" y2="38" stroke="#0f172a" strokeWidth="3.5" strokeLinecap="round" />
                <path
                  d="M7 6 L25 11 L7 18 Z"
                  fill={clamped >= 100 ? '#facc15' : '#dc2626'}
                  stroke="#0f172a"
                  strokeWidth="2.2"
                  strokeLinejoin="round"
                />
              </svg>
            </div>

            {/* Bunny Runner Positioned at Exact Loading Percentage */}
            <div
              data-testid="loading-bunny"
              className="pointer-events-none absolute -top-[86px] sm:-top-[108px] -translate-x-[48%] transition-[left] duration-300 ease-out motion-reduce:transition-none"
              style={{ left: `${Math.max(4, Math.min(96, clamped))}%` }}
            >
              <span
                aria-hidden="true"
                className="anim-dust-puff absolute bottom-3 left-7 h-3.5 w-3.5 rounded-full bg-white/90"
              />
              <span
                aria-hidden="true"
                className="anim-dust-puff absolute bottom-4 left-10 h-2.5 w-2.5 rounded-full bg-amber-100/90"
                style={{ animationDelay: '0.24s' }}
              />
              <span
                aria-hidden="true"
                className="anim-dust-puff absolute bottom-2.5 left-5 h-2.5 w-2.5 rounded-full bg-sky-100/85"
                style={{ animationDelay: '0.46s' }}
              />
              <RunningBunnySvg />
            </div>

            {/* Crisp Chunky Game Loading Bar */}
            <div className="h-5 sm:h-6 w-full overflow-hidden rounded-full bg-slate-950/85 border-[3px] border-slate-950 shadow-[0_5px_0_rgba(15,23,42,0.6),inset_0_2px_4px_rgba(0,0,0,0.5)]">
              <div
                className="relative h-full rounded-full transition-[width] duration-300 ease-out motion-reduce:transition-none"
                style={{
                  width: `${clamped}%`,
                  background: 'linear-gradient(90deg, #38bdf8 0%, #facc15 48%, #f97316 100%)',
                }}
              >
                <span
                  aria-hidden="true"
                  className="anim-ks-shine motion-reduce:animate-none pointer-events-none absolute inset-y-0 left-0 w-12 bg-white/45"
                />
              </div>
            </div>
          </div>

          {/* Stage Label & Crisp Percentage Readout */}
          <div className="mt-3.5 flex items-center justify-between gap-3 px-1">
            <span
              data-testid="loading-stage"
              className="font-display text-sm sm:text-base font-extrabold text-white hud-stroke-sm truncate"
            >
              {stageLabel}
            </span>
            <span
              data-testid="loading-percent"
              className="font-mono-num text-xl sm:text-2xl font-extrabold text-amber-300 hud-stroke shrink-0"
            >
              {clamped}%
            </span>
          </div>
        </div>
      </div>

      {/* Bottom Rotating Tip over Phewa Lake */}
      <p
        data-testid="loading-tip"
        className="relative z-10 max-w-md text-center text-xs sm:text-sm font-bold text-white hud-stroke-sm leading-relaxed min-h-[2.5rem] flex items-center justify-center"
      >
        {LOADING_TIPS[tipIndex]}
      </p>
    </div>
  );
};
