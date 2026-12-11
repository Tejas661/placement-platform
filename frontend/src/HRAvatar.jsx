import { useEffect, useState } from "react";

// How wide open the mouth is (0 to 1). It moves like speech while `talking`, and closes when she stops.
function useMouth(talking) {
  const [open, setOpen] = useState(0);
  useEffect(() => {
    let target = 0;
    let now = 0;
    let tick = 0;
    const id = setInterval(() => {
      tick += 1;
      if (talking && tick % 3 === 0) target = Math.random() < 0.18 ? 0.08 : 0.25 + Math.random() * 0.75;
      if (!talking) target = 0;
      now += (target - now) * 0.5;
      setOpen(now < 0.02 ? 0 : now);
    }, 45);
    return () => clearInterval(id);
  }, [talking]);
  return open;
}


// Ananya, the HR interviewer. A drawn character whose mouth moves while she speaks.
export default function HRAvatar({ talking, listening, thinking }) {
  const o = useMouth(talking);
  const corner = 259 + o * 3;
  const mouth = `M180 ${corner} Q200 ${261 - o * 3} 220 ${corner} Q200 ${272 + o * 15} 180 ${corner} Z`;
  const cls = `av${talking ? " talking" : ""}${listening ? " listening" : ""}${thinking ? " thinking" : ""}`;
  return (
    <svg className={cls} viewBox="0 0 400 480" preserveAspectRatio="xMidYMax slice" role="img"
      aria-label="Ananya, the HR interviewer">
      <defs>
        <linearGradient id="av-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#1E4A40" />
          <stop offset="1" stopColor="#0E1A16" />
        </linearGradient>
        <linearGradient id="av-skin" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#F4CDAA" />
          <stop offset="1" stopColor="#E9B890" />
        </linearGradient>
        <clipPath id="av-mouth"><path d={mouth} /></clipPath>
      </defs>
      <rect width="400" height="480" fill="url(#av-bg)" />
      <rect x="250" y="40" width="110" height="150" rx="8" fill="#2D6A5A" opacity=".35" />
      <path d="M305 40v150M250 115h110" stroke="#0E1A16" strokeWidth="3" opacity=".5" />
      <circle cx="70" cy="90" r="46" fill="#E3B341" opacity=".08" />
      <circle cx="340" cy="300" r="60" fill="#3FA386" opacity=".09" />
      <circle cx="40" cy="330" r="26" fill="#3FA386" opacity=".1" />

      <g className="av-breathe">
        {/* hair behind the shoulders */}
        <path d="M108 190C96 88 158 46 205 46c56 0 102 46 90 144 6 70 14 140-8 196H118c-22-56-14-126-10-196Z" fill="#2B1A16" />
        {/* body */}
        <path d="M30 480c8-92 70-128 128-140h84c58 12 120 48 128 140Z" fill="#243457" />
        <path d="M160 340l40 78 40-78Z" fill="#F7F4EE" />
        <path d="M156 340l44 82-26 24-48-70Z" fill="#2F4474" />
        <path d="M244 340l-44 82 26 24 48-70Z" fill="#2F4474" />
        <rect x="262" y="400" width="74" height="38" rx="7" fill="#F7F4EE" />
        <text x="299" y="416" textAnchor="middle" fontSize="12" fontWeight="700" fill="#243457" fontFamily="Arial,sans-serif">Ananya</text>
        <text x="299" y="431" textAnchor="middle" fontSize="10" fill="#4A5A78" fontFamily="Arial,sans-serif">HR Manager</text>
      </g>

      <g className="av-head">
        {/* neck */}
        <path d="M176 280v66c12 16 36 16 48 0v-66Z" fill="url(#av-skin)" />
        <path d="M176 318c14 14 34 14 48 0v-14c-14 12-34 12-48 0Z" fill="#D9A27A" opacity=".55" />
        {/* ears and earrings */}
        <ellipse cx="119" cy="208" rx="12" ry="20" fill="#EDBE98" />
        <ellipse cx="281" cy="208" rx="12" ry="20" fill="#EDBE98" />
        <circle cx="117" cy="234" r="4.5" fill="#E3B341" />
        <circle cx="283" cy="234" r="4.5" fill="#E3B341" />
        {/* face */}
        <path d="M118 188c0-68 38-94 82-94s82 26 82 94c0 62-38 112-82 112s-82-50-82-112Z" fill="url(#av-skin)" />
        {/* hair front */}
        <path d="M113 190C108 108 160 64 208 66c50 2 82 44 78 124-14-44-44-70-84-76-38 8-66 34-89 76Z" fill="#2B1A16" />
        <path d="M150 90c24-16 60-18 86 2" stroke="#4A332C" strokeWidth="5" fill="none" strokeLinecap="round" opacity=".6" />
        {/* eyebrows */}
        <g className="av-brows" stroke="#2B1A16" strokeWidth="5" strokeLinecap="round" fill="none">
          <path d="M150 166q19-12 38-2" />
          <path d="M212 164q19-10 38 2" />
        </g>
        {/* eyes */}
        <ellipse cx="170" cy="192" rx="15" ry="9.5" fill="#fff" />
        <ellipse cx="230" cy="192" rx="15" ry="9.5" fill="#fff" />
        <circle cx="171" cy="193" r="7" fill="#4B3027" />
        <circle cx="231" cy="193" r="7" fill="#4B3027" />
        <circle cx="171" cy="193" r="3.4" fill="#120B09" />
        <circle cx="231" cy="193" r="3.4" fill="#120B09" />
        <circle cx="173.5" cy="190.5" r="1.8" fill="#fff" />
        <circle cx="233.5" cy="190.5" r="1.8" fill="#fff" />
        <path d="M153 188q17-14 34 0M213 188q17-14 34 0" stroke="#2B1A16" strokeWidth="3" fill="none" strokeLinecap="round" />
        <ellipse className="av-lid" cx="170" cy="190" rx="16.5" ry="11" fill="#EFC29D" />
        <ellipse className="av-lid r" cx="230" cy="190" rx="16.5" ry="11" fill="#EFC29D" />
        {/* nose and cheeks */}
        <path d="M200 204q-5 22-10 30 10 6 20 0" stroke="#D6A07C" strokeWidth="2.6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <ellipse cx="148" cy="238" rx="17" ry="10" fill="#F08A7E" opacity=".22" />
        <ellipse cx="252" cy="238" rx="17" ry="10" fill="#F08A7E" opacity=".22" />
        {/* mouth */}
        <path d={mouth} fill={o > 0.12 ? "#5A1F2B" : "#C9605C"} stroke="#B5524E" strokeWidth="2.4" strokeLinejoin="round" />
        {o > 0.3 && <rect x="184" y="258" width="32" height="5" rx="2.5" fill="#fff" opacity=".92" clipPath="url(#av-mouth)" />}
        {o > 0.55 && <ellipse cx="200" cy={273 + o * 6} rx="11" ry="4.5" fill="#C45A62" clipPath="url(#av-mouth)" />}
      </g>
    </svg>
  );
}
