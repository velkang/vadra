import { useState } from 'react'

export function CopyReceiptLink({ url }: { url: string }) {
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'failed'>('idle')

  async function copy() {
    try {
      await navigator.clipboard.writeText(url)
      setCopyState('copied')
    } catch {
      setCopyState('failed')
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <button
        type="button"
        onClick={copy}
        className="button-secondary"
      >
        Copy receipt link
      </button>
      <span className="text-sm break-all text-muted" role="status">
        {copyState === 'copied' ? 'Receipt link copied.' : copyState === 'failed' ? `Could not copy. Use this link: ${url}` : null}
      </span>
    </div>
  )
}
