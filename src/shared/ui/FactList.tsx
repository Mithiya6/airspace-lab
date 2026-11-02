import type { ReactNode } from 'react'

type Fact = Readonly<{ label: string; value: ReactNode }>

/** Label on the left, value on the right edge, on a 28px pitch: the panel's secondary facts. */
export function FactList({ facts }: Readonly<{ facts: readonly Fact[] }>) {
  return (
    <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2">
      {facts.map(({ label, value }) => (
        <div key={label} className="contents">
          <dt className="text-fg-muted">{label}</dt>
          <dd className="m-0 text-end">{value}</dd>
        </div>
      ))}
    </dl>
  )
}
