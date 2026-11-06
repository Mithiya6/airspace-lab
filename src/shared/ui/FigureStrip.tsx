import type { ReactNode } from 'react'
import { cn } from './cn.ts'

type Figure = Readonly<{ label: string; value: ReactNode }>

export function FigureStrip({ figures }: Readonly<{ figures: readonly Figure[] }>) {
  return (
    <dl className="m-0 flex border-y border-line">
      {figures.map(({ label, value }, i) => (
        <div key={label} className={cn('min-w-fit flex-1 py-2.5', i > 0 && 'border-s border-line ps-3', i < figures.length - 1 && 'pe-3')}>
          <dt className="text-xs text-fg-muted">{label}</dt>
          <dd className="m-0 whitespace-nowrap text-figure font-medium">{value}</dd>
        </div>
      ))}
    </dl>
  )
}
