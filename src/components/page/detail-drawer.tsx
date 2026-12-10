'use client'

import { useRef } from 'react'
import type { ReactNode } from 'react'

import { X } from 'lucide-react'

import { Dialog, DialogClose, DialogTitle, RightDrawerContent } from '@/components/ui/dialog'

export function DetailDrawer({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean
  onClose: () => void
  title: ReactNode
  children: ReactNode
}) {
  const returnFocus = useRef<HTMLElement | null>(null)

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose()
      }}
    >
      <RightDrawerContent
        aria-describedby={undefined}
        className="max-w-xl"
        onOpenAutoFocus={() => {
          returnFocus.current =
            document.activeElement instanceof HTMLElement ? document.activeElement : null
        }}
        onCloseAutoFocus={(event) => {
          if (returnFocus.current?.isConnected) {
            event.preventDefault()
            returnFocus.current.focus()
          }
        }}
      >
        <header className="flex shrink-0 items-center justify-between gap-3 border-b px-4 py-3">
          <DialogTitle className="min-w-0 break-words leading-snug">{title}</DialogTitle>
          <DialogClose
            aria-label="Đóng chi tiết"
            className="grid size-10 shrink-0 place-items-center rounded-md hover:bg-muted"
          >
            <X className="size-5" aria-hidden="true" />
          </DialogClose>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain break-words p-4">
          {children}
        </div>
      </RightDrawerContent>
    </Dialog>
  )
}
