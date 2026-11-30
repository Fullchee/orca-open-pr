import type { Lookup } from './pull-request.ts'

export type PullRequestState = { state: 'OPEN' | 'CLOSED' | 'MERGED'; isDraft: boolean }
/** The state of the pull request at this URL, or null when `gh` can't read it. */
export type ReadState = (url: string) => Promise<PullRequestState | null>

export type Look = {
  tone: 'neutral' | 'accent' | 'success' | 'warning' | 'danger'
  icon: 'branch' | 'edit' | 'check' | 'close' | 'remove' | 'open-external'
  tooltip: string
}

const SHOW_IT = 'show it in Source Control (⌘⌥P)'

// Orca offers no purple tone and the theme's accent can look like plain text, so each state also has its own icon.
const LOOKS = {
  OPEN: { tone: 'success', icon: 'branch', label: 'Open' },
  DRAFT: { tone: 'warning', icon: 'edit', label: 'Draft' },
  MERGED: { tone: 'accent', icon: 'check', label: 'Merged' },
  CLOSED: { tone: 'danger', icon: 'close', label: 'Closed' },
} as const

/** How the status bar button shows the workspace's pull request: coloured by its state, grey when there is none. */
export async function lookOf(lookup: Lookup, readState: ReadState): Promise<Look> {
  // statusBar.update keeps fields it isn't given, so every look names its icon.
  if ('problem' in lookup) return { tone: 'neutral', icon: 'remove', tooltip: lookup.problem }
  const pullRequest = await readState(lookup.url)
  if (!pullRequest) return { tone: 'neutral', icon: 'open-external', tooltip: `Pull request: ${SHOW_IT}` }
  const { tone, icon, label } = LOOKS[pullRequest.isDraft && pullRequest.state === 'OPEN' ? 'DRAFT' : pullRequest.state]
  return { tone, icon, tooltip: `${label} pull request: ${SHOW_IT}` }
}
