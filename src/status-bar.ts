import type { Lookup } from './pull-request.ts'

export type PullRequestState = { state: 'OPEN' | 'CLOSED' | 'MERGED'; isDraft: boolean }
/** The state of the pull request at this URL, or null when `gh` can't read it. */
export type ReadState = (url: string) => Promise<PullRequestState | null>

export type Look = { tone: 'neutral' | 'accent' | 'success' | 'warning' | 'danger'; tooltip: string }

const OPEN_IT = "open it in Orca's browser (⌘⌥P)"

// Orca offers no purple tone, so merged takes the theme's accent.
const LOOKS = {
  OPEN: { tone: 'success', label: 'Open' },
  DRAFT: { tone: 'warning', label: 'Draft' },
  MERGED: { tone: 'accent', label: 'Merged' },
  CLOSED: { tone: 'danger', label: 'Closed' },
} as const

/** How the status bar button shows the workspace's pull request: coloured by its state, grey when there is none. */
export async function lookOf(lookup: Lookup, readState: ReadState): Promise<Look> {
  if ('problem' in lookup) return { tone: 'neutral', tooltip: lookup.problem }
  const pullRequest = await readState(lookup.url)
  if (!pullRequest) return { tone: 'neutral', tooltip: `Pull request: ${OPEN_IT}` }
  const { tone, label } = LOOKS[pullRequest.isDraft && pullRequest.state === 'OPEN' ? 'DRAFT' : pullRequest.state]
  return { tone, tooltip: `${label} pull request: ${OPEN_IT}` }
}
