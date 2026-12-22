const PALETTES = {
  rose: { petal: '#F4C6D7', petalDeep: '#DC85A4', center: '#F2C14E', leaf: '#7E9C77' },
  sunflower: { petal: '#F2C14E', petalDeep: '#D99B26', center: '#6B4828', leaf: '#759668' },
  tulip: { petal: '#F2B8C6', petalDeep: '#C96F8A', center: '#F8E1A6', leaf: '#7A9975' },
  daisy: { petal: '#FFFFFF', petalDeep: '#EDE7DC', center: '#F0BC42', leaf: '#82A17B' },
  lavender: { petal: '#D8C9E8', petalDeep: '#9E82C4', center: '#7B60A3', leaf: '#7E9680' },
};

export function FlowerIllustration({ slug = 'rose', stage = 5, className = 'w-48 h-48' }) {
  const colors = PALETTES[slug] || PALETTES.rose;

  return (
    <svg
      viewBox="0 0 180 180"
      fill="none"
      className={`${className} ${stage === 5 ? 'animate-bloom' : ''}`}
      role="img"
      aria-label={`${slug} at growth stage ${stage}`}
    >
      {/* Terracotta soil base */}
      <ellipse cx="90" cy="152" rx="44" ry="12" fill="#E3CEBC" />
      <ellipse cx="90" cy="150" rx="34" ry="8" fill="#8C6B53" />

      {stage === 1 && (
        <g>
          <ellipse cx="90" cy="146" rx="7" ry="10" transform="rotate(-18 90 146)" fill="#B38A62" />
          <path d="M88 140C91 143 92 148 89 152" stroke="#7A5B3E" strokeWidth="1.5" strokeLinecap="round" />
        </g>
      )}

      {stage >= 2 && (
        <g className={stage >= 4 ? 'animate-sway' : ''}>
          {/* Stem */}
          <path
            d={
              stage === 2
                ? 'M90 148 C90 132 88 124 90 116'
                : stage === 3
                ? 'M90 148 C89 124 93 102 90 88'
                : 'M90 148 C88 118 94 90 90 64'
            }
            stroke="#49634D"
            strokeWidth={stage === 2 ? 3.5 : 4.5}
            strokeLinecap="round"
          />

          {/* Lower sprout leaves */}
          <path
            d="M90 128 C74 124 68 112 72 106 C81 107 88 115 90 128Z"
            fill={colors.leaf}
          />
          <path
            d="M90 124 C106 120 112 108 108 102 C99 103 92 111 90 124Z"
            fill="#A8BFA0"
          />

          {stage >= 3 && (
            <>
              <path
                d="M90 104 C70 98 62 84 68 78 C79 80 88 90 90 104Z"
                fill="#A8BFA0"
              />
              <path
                d="M90 98 C110 92 118 78 112 72 C101 74 92 84 90 98Z"
                fill={colors.leaf}
              />
            </>
          )}

          {stage === 4 && (
            <g transform="translate(90,62)">
              <path
                d="M0 6 C-12 -2 -12 -18 0 -26 C12 -18 12 -2 0 6Z"
                fill={colors.petal}
                stroke={colors.petalDeep}
                strokeWidth="2"
              />
              <path
                d="M-6 8 C-2 0 2 0 6 8 C2 10 -2 10 -6 8Z"
                fill="#49634D"
              />
            </g>
          )}

          {stage === 5 && (
            <g transform="translate(90,56)">
              {slug === 'lavender' ? (
                <g>
                  {[0, -14, 14].map((xOffset, idx) => (
                    <g key={xOffset} transform={`translate(${xOffset}, ${idx === 0 ? -12 : 2})`}>
                      {[-10, -2, 6, 14, 22].map((yPos) => (
                        <g key={yPos}>
                          <ellipse cx="-5" cy={yPos} rx="5" ry="3.5" fill={colors.petalDeep} />
                          <ellipse cx="5" cy={yPos + 2} rx="5" ry="3.5" fill={colors.petal} />
                        </g>
                      ))}
                    </g>
                  ))}
                </g>
              ) : slug === 'tulip' ? (
                <g>
                  <path
                    d="M0 20 C-22 18 -26 -8 -16 -24 C-8 -16 -4 -8 0 -22 C4 -8 8 -16 16 -24 C26 -8 22 18 0 20Z"
                    fill={colors.petal}
                    stroke={colors.petalDeep}
                    strokeWidth="2"
                  />
                  <path d="M-8 16 C-8 -2 0 -16 0 -22 C0 -16 8 -2 8 16Z" fill={colors.petalDeep} opacity="0.28" />
                </g>
              ) : (
                <g>
                  {Array.from({ length: slug === 'sunflower' ? 12 : slug === 'daisy' ? 10 : 8 }).map(
                    (_, i, arr) => {
                      const angle = (360 / arr.length) * i;
                      return (
                        <ellipse
                          key={angle}
                          cx="0"
                          cy={slug === 'sunflower' ? -24 : -20}
                          rx={slug === 'daisy' ? 7 : 11}
                          ry={slug === 'sunflower' ? 15 : 14}
                          fill={i % 2 === 0 ? colors.petal : colors.petalDeep}
                          transform={`rotate(${angle})`}
                        />
                      );
                    }
                  )}
                  <circle cx="0" cy="0" r={slug === 'sunflower' ? 15 : 11} fill={colors.center} />
                </g>
              )}
            </g>
          )}
        </g>
      )}
    </svg>
  );
}
