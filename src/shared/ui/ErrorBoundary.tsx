import { Component, type ErrorInfo, type ReactNode } from 'react'

export type ErrorFallbackProps = Readonly<{
  error: Error
  /** Clears the error and renders the children again. */
  reset: () => void
}>

type ErrorBoundaryProps = Readonly<{
  children: ReactNode
  fallback: (props: ErrorFallbackProps) => ReactNode
  onError?: (error: Error, info: ErrorInfo) => void
}>

type ErrorBoundaryState = { error: Error | null }

/**
 * Catches render errors in its children and shows `fallback` instead of a blank page.
 * React still requires a class for this — there is no hook equivalent.
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  override state: ErrorBoundaryState = { error: null }

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    // Anything can be thrown in JS; normalise to Error so the fallback is always typed.
    return { error: error instanceof Error ? error : new Error(String(error)) }
  }

  override componentDidCatch(error: Error, info: ErrorInfo): void {
    this.props.onError?.(error, info)
  }

  private readonly reset = (): void => {
    this.setState({ error: null })
  }

  override render(): ReactNode {
    const { error } = this.state
    return error ? this.props.fallback({ error, reset: this.reset }) : this.props.children
  }
}
