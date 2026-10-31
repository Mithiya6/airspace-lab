import { Layers } from 'lucide-react'
import { useState } from 'react'
import { AircraftDetails, AircraftList, TrafficStatus, useAircraftSelection } from '../../features/traffic/index.ts'
import { Button } from '../../shared/ui/Button.tsx'
import { Switch } from '../../shared/ui/Switch.tsx'
import { Tab, TabList, TabPanel, Tabs } from '../../shared/ui/Tabs.tsx'
import { ApiStatus } from '../ApiStatus.tsx'
import { DashboardLayout } from './DashboardLayout.tsx'
import { DashboardMap } from './DashboardMap.tsx'
import { useLayerVisibility } from './layerVisibilityStore.ts'

export default function DashboardPage() {
  const [isStartPanelOpen, setIsStartPanelOpen] = useState(false)
  // Details is open exactly when something is selected — no separate "isOpen" state to keep in sync.
  const selectedId = useAircraftSelection((s) => s.selectedId)
  const select = useAircraftSelection((s) => s.select)
  const showTraffic = useLayerVisibility((s) => s.visible.traffic)
  const setLayerVisible = useLayerVisibility((s) => s.setVisible)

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
              <Switch
                label="Live traffic"
                checked={showTraffic}
                onCheckedChange={(checked) => setLayerVisible('traffic', checked)}
                className="w-full"
              />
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
