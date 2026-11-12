import { AIRPORT_HEX } from './style.ts'

const ROWS = [
  {
    id: 'airport',
    label: 'Airport',
    mark: (
      <svg aria-hidden="true" className="size-3.5 shrink-0" viewBox="0 0 64 64">
        <circle cx="32" cy="32" r="9" fill={AIRPORT_HEX} />
        <rect x="29" y="6" width="6" height="14" rx="1" fill={AIRPORT_HEX} />
        <rect x="29" y="44" width="6" height="14" rx="1" fill={AIRPORT_HEX} />
        <rect x="6" y="29" width="14" height="6" rx="1" fill={AIRPORT_HEX} />
        <rect x="44" y="29" width="14" height="6" rx="1" fill={AIRPORT_HEX} />
      </svg>
    ),
  },
  {
    id: 'heliport',
    label: 'Heliport',
    mark: (
      <svg aria-hidden="true" className="size-3.5 shrink-0" viewBox="0 0 64 64">
        <circle cx="32" cy="32" r="18" fill="none" stroke={AIRPORT_HEX} strokeWidth="3" />
        <text
          x="32"
          y="39"
          textAnchor="middle"
          fill={AIRPORT_HEX}
          fontFamily="Public Sans, system-ui, sans-serif"
          fontSize="24"
          fontWeight="700"
        >
          H
        </text>
      </svg>
    ),
  },
  {
    id: 'seaplane',
    label: 'Seaplane base',
    mark: (
      <svg aria-hidden="true" className="size-3.5 shrink-0" viewBox="0 0 64 64">
        <circle cx="32" cy="26" r="11" fill={AIRPORT_HEX} />
        <path
          d="M12 44 C18 38, 24 50, 32 44 C40 38, 46 50, 52 44"
          fill="none"
          stroke={AIRPORT_HEX}
          strokeWidth="3"
          strokeLinecap="round"
        />
      </svg>
    ),
  },
] as const

export function AirportsLegend() {
  return (
    <figure className="m-0 flex flex-col gap-2">
      <figcaption className="text-xs text-fg-muted">FAA airfields in the region</figcaption>
      <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
        {ROWS.map(({ id, label, mark }) => (
          <li key={id} className="flex items-center gap-2.5">
            {mark}
            <span>{label}</span>
          </li>
        ))}
      </ul>
      <p className="m-0 text-xs text-fg-faint">Idents show when zoomed in. Closed airfields look dimmer.</p>
    </figure>
  )
}
