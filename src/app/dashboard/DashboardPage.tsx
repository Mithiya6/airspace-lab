import { Layers } from 'lucide-react'
import { useState } from 'react'
import { AircraftDetails, AircraftList, TrafficStatus, useAircraftSelection } from '../../features/traffic/index.ts'
import { Button } from '../../shared/ui/Button.tsx'
import { Tab, TabList, TabPanel, Tabs } from '../../shared/ui/Tabs.tsx'
import { ApiStatus } from '../ApiStatus.tsx'
import { DashboardLayout } from './DashboardLayout.tsx'
import { DashboardMap } from './DashboardMap.tsx'

export default function DashboardPage() {
  const [isStartPanelOpen, setIsStartPanelOpen] = useState(false)
  // Details is open exactly when something is selected — no separate "isOpen" state to keep in sync.
  const selectedId = useAircraftSelection((s) => s.selectedId)
  const select = useAircraftSelection((s) => s.select)

  return (
    <DashboardLayout
      map={<DashboardMap />}
      mapControls={
        <Button
          aria-expanded={isStartPanelOpen}
          aria-controls="dashboard-start-panel"
          onClick={() => setIsStartPanelOpen((open) => !open)}
          className="shadow-lg"
        >
          <Layers aria-hidden="true" size={18} />
          Layers & traffic
        </Button>
      }
      startPanel={{
        title: 'Layers & traffic',
        isOpen: isStartPanelOpen,
        onClose: () => setIsStartPanelOpen(false),
        content: (
          <Tabs defaultSelectedKey="traffic">
            <TabList aria-label="Panel sections">
              <Tab id="layers">Layers</Tab>
              <Tab id="traffic">Traffic</Tab>
            </TabList>
            <TabPanel id="layers">
              <p className="text-fg-muted">Layer controls will appear here.</p>
            </TabPanel>
            <TabPanel id="traffic">
              <AircraftList />
            </TabPanel>
          </Tabs>
        ),
      }}
      endPanel={{
        title: 'Details',
        isOpen: selectedId !== null,
        onClose: () => select(null),
        content: <AircraftDetails />,
      }}
      statusBar={
        <>
          <span className="rounded-full border border-warn-line bg-warn-bg px-2 py-0.5 font-bold text-warn-fg">
            Not for operational use
          </span>
          <div className="ms-auto flex gap-4">
            <TrafficStatus />
            <ApiStatus />
          </div>
        </>
      }
    />
  )
}
