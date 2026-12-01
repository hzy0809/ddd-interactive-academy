import { useSyncExternalStore } from 'react'
import { localReviewDay } from './review'

const listeners = new Set<() => void>()
let day: string
let timer: number

function refresh() {
  window.clearTimeout(timer)
  const now = new Date()
  const nextDay = localReviewDay(now)
  const nextMidnight = new Date(now)
  nextMidnight.setHours(24, 0, 0, 0)
  // Periodic checks also pick up changes to the device clock or time zone.
  timer = window.setTimeout(refresh, Math.min(60_000, nextMidnight.getTime() - now.getTime()))
  if (day !== nextDay) {
    day = nextDay
    listeners.forEach((notify) => notify())
  }
}

function subscribe(notify: () => void) {
  listeners.add(notify)
  if (listeners.size === 1) {
    refresh()
    window.addEventListener('focus', refresh)
    window.addEventListener('pageshow', refresh)
    document.addEventListener('visibilitychange', refresh)
  }
  return () => {
    listeners.delete(notify)
    if (listeners.size === 0) {
      window.clearTimeout(timer)
      window.removeEventListener('focus', refresh)
      window.removeEventListener('pageshow', refresh)
      document.removeEventListener('visibilitychange', refresh)
    }
  }
}

export function useReviewDay() {
  return useSyncExternalStore(subscribe, localReviewDay)
}
