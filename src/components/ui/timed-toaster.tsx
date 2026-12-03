'use client'

import { ToastBar, Toaster } from 'react-hot-toast'

export function TimedToaster() {
  return (
    <Toaster
      position="top-center"
      // The 400 ms exit animation is included in the 3-second lifetime.
      toastOptions={{ duration: 2600, removeDelay: 400 }}
    >
      {(toast) => <ToastBar toast={toast} style={{ pointerEvents: 'none' }} />}
    </Toaster>
  )
}
