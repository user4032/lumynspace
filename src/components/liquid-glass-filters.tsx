export function LiquidGlassFilters() {
  return <svg width="0" height="0" aria-hidden="true" focusable="false" className="pointer-events-none absolute">
    <defs>
      {[{ id: "lumyn-liquid-refraction", scale: 14 }, { id: "lumyn-liquid-refraction-small", scale: 7 }].map(({ id, scale }) => <filter key={id} id={id} x="-20%" y="-20%" width="140%" height="140%" colorInterpolationFilters="sRGB">
        <feTurbulence type="fractalNoise" baseFrequency="0.008 0.012" numOctaves="1" seed="17" result="waves" />
        <feGaussianBlur in="waves" stdDeviation="1.5" result="softWaves" />
        <feDisplacementMap in="SourceGraphic" in2="softWaves" scale={scale} xChannelSelector="R" yChannelSelector="G" />
      </filter>)}
    </defs>
  </svg>
}
