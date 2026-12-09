import { useEffect } from 'react'

const ACTIVITY_EVENTS = ['pointerdown', 'pointermove', 'keydown'] as const

/** Calls onIdle after ms without any pointer or keyboard activity. Does nothing while inactive. */
export function useIdleTimeout(active: boolean, ms: number, onIdle: () => void): void {
  useEffect(() => {
    if (!active) return
    let timer = setTimeout(onIdle, ms)
    const restart = () => {
      clearTimeout(timer)
      timer = setTimeout(onIdle, ms)
    }
    ACTIVITY_EVENTS.forEach((name) => window.addEventListener(name, restart))
    return () => {
      clearTimeout(timer)
      ACTIVITY_EVENTS.forEach((name) => window.removeEventListener(name, restart))
    }
  }, [active, ms, onIdle])
}
