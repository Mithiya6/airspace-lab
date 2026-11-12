export function DataCredits() {
  return (
    <p className="m-0 min-w-0 truncate [&_a]:text-fg-muted hover:[&_a]:text-fg">
      Traffic ©{' '}
      <a href="https://adsb.lol" target="_blank" rel="noreferrer">
        adsb.lol
      </a>{' '}
      (ODbL)
      <Separator />
      Airspace, airports, restrictions and drone grid:{' '}
      <a href="https://adds-faa.opendata.arcgis.com" target="_blank" rel="noreferrer">
        FAA
      </a>
      <Separator />
      Weather:{' '}
      <a href="https://aviationweather.gov" target="_blank" rel="noreferrer">
        NOAA/NWS Aviation Weather Center
      </a>
      <Separator />
      TFRs:{' '}
      <a href="https://tfr.faa.gov" target="_blank" rel="noreferrer">
        tfr.faa.gov
      </a>
      <Separator />
      Elevation: Copernicus DEM via{' '}
      <a href="https://open-meteo.com" target="_blank" rel="noreferrer">
        Open-Meteo
      </a>{' '}
      (CC BY 4.0)
      <Separator />
      <a href="https://openfreemap.org" target="_blank" rel="noreferrer">
        OpenFreeMap
      </a>
      {' · '}
      <a href="https://openmaptiles.org" target="_blank" rel="noreferrer">
        © OpenMapTiles
      </a>
      {' · '}
      <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
        OpenStreetMap
      </a>
    </p>
  )
}

function Separator() {
  return <span aria-hidden="true"> · </span>
}
