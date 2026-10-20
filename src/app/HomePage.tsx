import { ApiStatus } from './ApiStatus.tsx'

export default function HomePage() {
  return (
    <div className="max-w-prose space-y-4">
      <h1 className="text-2xl font-bold">Live UTM traffic</h1>
      <p>Foundation build (M0). The live traffic map arrives in M1.</p>
      <ApiStatus />
    </div>
  )
}
