'use client'

import { useCallback, useEffect, useRef } from 'react'

const PIN_THRESHOLD_PX = 96

export function useStickToBottom(scrollTrigger: unknown, active: boolean) {
  const containerRef = useRef<HTMLDivElement>(null)
  const bottomRef = useRef<HTMLDivElement>(null)
  const pinnedRef = useRef(true)
  const rafRef = useRef<number | null>(null)

  const scrollToBottom = useCallback((behavior: ScrollBehavior = 'smooth') => {
    const el = containerRef.current
    if (!el) return

    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current)
    }

    rafRef.current = requestAnimationFrame(() => {
      const target = el.scrollHeight - el.clientHeight
      if (behavior === 'auto') {
        el.scrollTop = target
      } else {
        el.scrollTo({ top: target, behavior: 'smooth' })
      }
      rafRef.current = null
    })
  }, [])

  useEffect(() => {
    const el = containerRef.current
    if (!el) return

    const onScroll = () => {
      const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight
      pinnedRef.current = distanceFromBottom <= PIN_THRESHOLD_PX
    }

    el.addEventListener('scroll', onScroll, { passive: true })
    onScroll()
    return () => el.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    const el = containerRef.current
    if (!el) return

    const observer = new ResizeObserver(() => {
      if (pinnedRef.current) {
        scrollToBottom(active ? 'auto' : 'smooth')
      }
    })

    observer.observe(el)
    for (const child of el.children) {
      observer.observe(child)
    }

    return () => observer.disconnect()
  }, [active, scrollToBottom])

  useEffect(() => {
    if (!pinnedRef.current) return
    scrollToBottom(active ? 'auto' : 'smooth')
  }, [scrollTrigger, active, scrollToBottom])

  useEffect(() => {
    if (active) {
      pinnedRef.current = true
      scrollToBottom('auto')
    }
  }, [active, scrollToBottom])

  return { containerRef, bottomRef, scrollToBottom }
}
