// 「よくできました」の猫のはんこ。押した時に1.6秒だけ画面に出る（うるさくしない・毎回同じ動き）
export default function Hanko() {
  return (
    <div className="hanko-back" aria-hidden="true">
      <svg className="hanko" viewBox="0 0 200 200" width="70%" style={{ maxWidth: 360 }}>
        <circle cx="100" cy="100" r="92" fill="#fffdf7" opacity="0.92" />
        <g fill="none" stroke="#e03131" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="100" cy="100" r="92" />
          <circle cx="100" cy="100" r="80" strokeWidth="3" />
          {/* 猫の顔 */}
          <path d="M70 86 L74 50 L90 64 Q100 61 110 64 L126 50 L130 86 Q130 110 100 112 Q70 110 70 86 Z" />
          <circle cx="88" cy="85" r="4" fill="#e03131" stroke="none" />
          <circle cx="112" cy="85" r="4" fill="#e03131" stroke="none" />
          <path d="M96 95 Q100 99 104 95" strokeWidth="4" />
          <path d="M62 90 L80 92 M62 100 L80 98 M138 90 L120 92 M138 100 L120 98" strokeWidth="3" />
        </g>
        <text x="100" y="146" textAnchor="middle" fill="#e03131" fontSize="21" fontWeight="800" fontFamily="sans-serif" textLength="128" lengthAdjust="spacingAndGlyphs">よくできました</text>
      </svg>
    </div>
  )
}
