import type { DriftReport } from './drift'
import type { Handoff, Snapshot } from './types'
import { meta } from './workspace'

export type HandoffExportPayload = {
  schema: string
  workspace: string
  slug: string
  exportedAt: string
  run: Snapshot
  handoff: (Handoff & { drift?: DriftReport }) | null
}

export function buildHandoffPayload(run: Snapshot, handoff?: Handoff, drift?: DriftReport): HandoffExportPayload {
  return {
    schema: 'xuzhe-92-dewpoint/handoff-v2',
    workspace: meta.title,
    slug: meta.slug,
    exportedAt: new Date().toISOString(),
    run,
    handoff: handoff ? { ...handoff, drift } : null,
  }
}

export function exportHandoff(run: Snapshot, handoff?: Handoff, drift?: DriftReport) {
  const payload = buildHandoffPayload(run, handoff, drift)
  const text = JSON.stringify(payload, null, 2)
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json;charset=utf-8' }))
  const anchor = Object.assign(document.createElement('a'), {
    href: url,
    download: meta.slug + '-' + run.id.slice(0, 8) + '.json',
  })
  document.body.append(anchor)
  anchor.click()
  anchor.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
