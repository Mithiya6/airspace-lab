import type { Bounds } from '@common/geo.ts'
import type { WeatherSnapshot } from '@common/weather.ts'

export type WeatherProvider = {
  getWeather(bounds: Bounds): Promise<WeatherSnapshot>
}
