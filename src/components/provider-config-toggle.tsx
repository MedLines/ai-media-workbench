'use client'

import { Fragment, useEffect, useState } from 'react'
import { usePathname } from 'next/navigation'
import { SlidersHorizontal, X } from 'lucide-react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { cn } from '@/lib/utils'
import { providerHeaderControlClass } from '@/components/provider-config-header-styles'

const STORAGE_KEY = 'provider-config-panel-open'
const LAYOUT_ID = 'provider-config-shell'

const EASE_OUT: [number, number, number, number] = [0.215, 0.61, 0.355, 1]
const EASE_IN_OUT: [number, number, number, number] = [0.645, 0.045, 0.355, 1]
const BLUR_MID = 'blur(4px)'
const BLUR_NONE = 'blur(0px)'

export type ProviderConfigPill = {
  label: string
  detail: string
}

export function ProviderConfigToggle({
  pills,
  warning,
}: {
  pills: ProviderConfigPill[]
  warning?: string | null
}) {
  const pathname = usePathname()
  const shouldReduceMotion = useReducedMotion()
  const [open, setOpen] = useState(false)
  const [ready, setReady] = useState(false)
  const [shellBlurred, setShellBlurred] = useState(false)
  const show = /^\/projects\/(?!new$)[^/]+$/.test(pathname)

  useEffect(() => {
    setOpen(localStorage.getItem(STORAGE_KEY) === 'true')
    setReady(true)
  }, [])

  if (!show) {
    return null
  }

  function setOpenState(next: boolean) {
    setOpen(next)
    localStorage.setItem(STORAGE_KEY, String(next))
  }

  const shellTransition = shouldReduceMotion
    ? { duration: 0 }
    : {
        layout: { duration: 0.24, ease: EASE_IN_OUT },
        filter: { duration: 0.12, ease: EASE_OUT },
      }

  const contentTransition = shouldReduceMotion
    ? { duration: 0 }
    : {
        duration: 0.2,
        ease: EASE_OUT,
        opacity: { duration: 0.2, ease: EASE_OUT },
        filter: { duration: 0.2, ease: EASE_OUT },
      }

  const contentExitTransition = shouldReduceMotion
    ? { duration: 0 }
    : {
        duration: 0.16,
        ease: EASE_OUT,
        opacity: { duration: 0.16, ease: EASE_OUT },
        filter: { duration: 0.16, ease: EASE_OUT },
      }

  const contentVariants = {
    initial: { opacity: 0, filter: BLUR_MID },
    animate: {
      opacity: 1,
      filter: BLUR_NONE,
      transition: contentTransition,
    },
    exit: {
      opacity: 0,
      filter: BLUR_MID,
      transition: contentExitTransition,
    },
  }

  return (
    <motion.div
      layout={ready}
      layoutId={LAYOUT_ID}
      transition={shellTransition}
      animate={{ filter: shellBlurred && !shouldReduceMotion ? BLUR_MID : BLUR_NONE }}
      onLayoutAnimationStart={() => {
        if (!shouldReduceMotion) {
          setShellBlurred(true)
        }
      }}
      onLayoutAnimationComplete={() => setShellBlurred(false)}
      className={cn(
        providerHeaderControlClass,
        'relative overflow-hidden border-border bg-surface-raised text-text-button shadow-dropdown',
      )}
    >
      <AnimatePresence initial={false} mode="wait">
        {open ? (
          <motion.div
            key="expanded"
            layout="position"
            variants={contentVariants}
            initial="initial"
            animate="animate"
            exit="exit"
            className="flex h-8 items-center gap-x-2 whitespace-nowrap px-2.5"
          >
            {pills.map((pill, index) => (
              <Fragment key={pill.label}>
                {index > 0 && <span aria-hidden className="h-3 w-px shrink-0 bg-border" />}
                <div className="flex shrink-0 items-center gap-1.5">
                  <span className="text-[10px] font-medium text-text-dim">{pill.label}</span>
                  <span className="text-[11px] text-text-primary">{pill.detail}</span>
                </div>
              </Fragment>
            ))}
            {warning && (
              <>
                <span aria-hidden className="h-3 w-px shrink-0 bg-border" />
                <span className="shrink-0 text-[10px] text-amber-400/90">{warning}</span>
              </>
            )}
            <span aria-hidden className="h-3 w-px shrink-0 bg-border" />
            <button
              type="button"
              onClick={() => setOpenState(false)}
              aria-label="Hide local provider configuration"
              className="flex size-5 shrink-0 items-center justify-center rounded-control-sm text-accent transition-[color,background-color,transform] duration-150 ease hover:bg-accent-muted active:scale-[0.97] motion-reduce:active:scale-100"
            >
              <X className="size-3.5" aria-hidden />
            </button>
          </motion.div>
        ) : (
          <motion.button
            key="collapsed"
            type="button"
            layout="position"
            variants={contentVariants}
            initial="initial"
            animate="animate"
            exit="exit"
            onClick={() => setOpenState(true)}
            aria-expanded={false}
            aria-label="Show local provider configuration"
            title={warning ?? undefined}
            className="relative flex h-8 items-center gap-1.5 px-3 transition-[color,transform] duration-150 ease active:scale-[0.97] motion-reduce:active:scale-100 hover:text-accent"
          >
            <SlidersHorizontal className="size-3.5 shrink-0" aria-hidden />
            <span>Providers</span>
            {warning && (
              <span className="absolute -right-0.5 -top-0.5 size-1.5 rounded-full bg-amber-400" aria-hidden />
            )}
          </motion.button>
        )}
      </AnimatePresence>
    </motion.div>
  )
}
