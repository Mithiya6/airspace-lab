import {
  Tab as AriaTab,
  TabList as AriaTabList,
  TabPanel as AriaTabPanel,
  Tabs as AriaTabs,
  type TabListProps as AriaTabListProps,
  type TabPanelProps as AriaTabPanelProps,
  type TabProps as AriaTabProps,
  type TabsProps as AriaTabsProps,
} from 'react-aria-components'
import { cn } from './cn.ts'

// className is narrowed to a string so cn() can merge it.
type WithClassName<P> = Omit<P, 'className'> & { className?: string }

export function Tabs({ className, ...props }: WithClassName<AriaTabsProps>) {
  return <AriaTabs className={cn('flex min-h-0 flex-col', className)} {...props} />
}

export function TabList<T extends object>({ className, ...props }: WithClassName<AriaTabListProps<T>>) {
  return <AriaTabList className={cn('flex shrink-0 gap-1 border-b border-line', className)} {...props} />
}

export function Tab({ className, ...props }: WithClassName<AriaTabProps>) {
  return (
    <AriaTab
      className={cn(
        'flex h-11 cursor-pointer items-center border-b-2 border-transparent px-3 font-medium text-fg-muted outline-none',
        'hover:text-fg data-selected:border-accent data-selected:text-fg',
        'data-focus-visible:rounded-control data-focus-visible:outline-2 data-focus-visible:outline-focus',
        className,
      )}
      {...props}
    />
  )
}

export function TabPanel({ className, ...props }: WithClassName<AriaTabPanelProps>) {
  return (
    <AriaTabPanel
      className={cn(
        'min-h-0 flex-1 pt-4 outline-none data-focus-visible:outline-2 data-focus-visible:outline-focus',
        className,
      )}
      {...props}
    />
  )
}
