import { useEffect, useState } from "react"

/**
 * Double-click guard for Convert buttons that swap in place to a
 * Cancel button while converting: the second click of a double-click
 * landed on Cancel and killed the job before any request was sent.
 * Cancel stays disabled for a short window after conversion starts;
 * a deliberate cancel after that works normally.
 *
 * The guard must engage in the same render that first shows Cancel:
 * setting it in an effect leaves one paint where Cancel is enabled,
 * and a fast second click lands exactly there.
 */
export const CANCEL_GUARD_MS = 800

export function isWithinCancelGuard(
  startedAt: number | null,
  now: number,
  windowMs: number = CANCEL_GUARD_MS,
): boolean {
  return startedAt !== null && now - startedAt < windowMs
}

export function useCancelGuard(isConverting: boolean): boolean {
  const [state, setState] = useState({ converting: false, guarded: false })

  // Adjust state during render when conversion starts/stops so the
  // Cancel button is disabled from its very first paint.
  if (isConverting !== state.converting) {
    setState({ converting: isConverting, guarded: isConverting })
  }

  useEffect(() => {
    if (!state.guarded) return
    const timer = setTimeout(
      () => setState((s) => ({ ...s, guarded: false })),
      CANCEL_GUARD_MS,
    )
    return () => clearTimeout(timer)
  }, [state.guarded])

  return isConverting && state.guarded
}
