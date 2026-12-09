import { useEffect, useState } from 'react'

/** Whole seconds left until the deadline (a timestamp in ms), ticking once a second. 0 when there is none. */
export function useSecondsUntil(deadline: number | null): number {
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    if (deadline === null) return
    const tick = () => setNow(Date.now())
    const firstTick = setTimeout(tick, 0)
    const timer = setInterval(tick, 1000)
    return () => {
      clearTimeout(firstTick)
      clearInterval(timer)
    }
  }, [deadline])

  return deadline === null ? 0 : Math.max(0, Math.ceil((deadline - now) / 1000))
}
