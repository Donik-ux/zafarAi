import { motion } from 'framer-motion'
export function Logo({ size = 32 }: { size?: number }) {
  return (
    <svg viewBox="0 0 88 76" width={size} height={size * 0.864} fill="none" aria-hidden className="logo">
      <path fill="currentColor" d="M1 5h21l26 46-10 19z" />
      <path fill="#B73959" d="M28 5h15l11 19-8 14z" />
      <path fill="#9C153C" d="M65 5h22L50 70H38z" />
      <path fill="#57001D" d="M38 70l10-19 12 1-10 18z" />
      <path fill="#C34A67" d="M65 5h22L60 52l-12-1z" />
    </svg>
  )
}
export function Wave() {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.97 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.85 }}
      className="wave"
      aria-hidden
    >
      <svg viewBox="0 0 760 158" fill="none" preserveAspectRatio="none">
        <defs>
          <linearGradient id="ink">
            <stop stopColor="currentColor" stopOpacity="0" />
            <stop offset=".19" stopColor="currentColor" stopOpacity=".58" />
            <stop offset=".36" stopColor="currentColor" stopOpacity=".9" />
            <stop offset=".48" stopColor="currentColor" stopOpacity="0" />
            <stop offset=".52" stopColor="currentColor" stopOpacity="0" />
            <stop offset=".65" stopColor="currentColor" stopOpacity=".95" />
            <stop offset=".81" stopColor="currentColor" stopOpacity=".58" />
            <stop offset="1" stopColor="currentColor" stopOpacity="0" />
          </linearGradient>
        </defs>
        {Array.from({ length: 36 }, (_, i) => {
          const t = i / 35
          return (
            <path
              key={i}
              stroke="url(#ink)"
              strokeWidth=".85"
              opacity={0.48 + 0.16 * Math.sin(t * Math.PI)}
              d={`M0 ${93 - 42 * t} C${88 + 58 * t} ${154 - 100 * t} ${154 + 54 * t} ${-68 + 216 * t} ${246 + 31 * t} ${63 + 50 * t} S324 ${136 - 138 * t} 380 ${81 + 7 * t} C450 ${4 + 174 * t} ${475 + 75 * t} ${164 - 170 * t} ${538 + 39 * t} ${82 - 36 * t} S${674 + 10 * t} ${28 + 147 * t} 760 ${103 - 46 * t}`}
            />
          )
        })}
      </svg>
      <div className="heroLogo">
        <Logo size={74} />
      </div>
    </motion.div>
  )
}
