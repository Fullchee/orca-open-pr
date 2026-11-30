import { assert, mockHost, mountWorker, test } from 'orca/testing'
import type { PullRequestState } from '../src/status-bar.ts'
import { createActivate } from '../src/worker.ts'

type Update = { id: string; tone: string; icon: string; tooltip: string }

const contextOf = (workspaceId: string) => ({ workspaceId, branch: 'feat-x', displayName: 'feat-x', terminals: [] })
const urlOf = (workspaceId: string) => `https://github.com/o/r/pull/${workspaceId}`

/** A worker whose workspaces each link the pull request named after them; `states` answers `gh` per URL. */
async function mountWithStates(states: Record<string, PullRequestState | null | Promise<PullRequestState | null>>) {
  const runOrca = async (args: string[]) => {
    const workspaceId = args[3]
    const url = urlOf(workspaceId)
    if (!(url in states)) {
      return JSON.stringify({ ok: true, result: { worktree: { path: '/repo/wt', branch: 'refs/heads/feat-x', linkedPR: null } } })
    }
    const linkedItems = [{ provider: 'github', type: 'pr', number: 1, url }]
    return JSON.stringify({ ok: true, result: { worktree: { path: '/repo/wt', branch: 'feat-x', linkedPR: 1, linkedItems } } })
  }
  const worker = await mountWorker(
    { default: createActivate({ runOrca, findByBranch: async () => null, readState: async (url) => states[url] ?? null }) },
    { host: mockHost({ results: { 'statusBar.update': { ok: true } } }) },
  )
  const focus = (workspaceId: string) => worker.emit('workspace.changed', { context: contextOf(workspaceId) })
  const updates = () => worker.host.callsOf('statusBar.update') as Update[]
  return { worker, focus, updates }
}

async function toneFor(state: PullRequestState | null) {
  const { focus, updates } = await mountWithStates({ [urlOf('a')]: state })
  await focus('a')
  return updates().map(({ tone }) => tone)
}

test('colours an open pull request green', async () => {
  assert.deepEqual(await toneFor({ state: 'OPEN', isDraft: false }), ['success'])
})

test('colours a draft pull request amber', async () => {
  assert.deepEqual(await toneFor({ state: 'OPEN', isDraft: true }), ['warning'])
})

test('colours a merged pull request with the theme accent', async () => {
  assert.deepEqual(await toneFor({ state: 'MERGED', isDraft: false }), ['accent'])
})

test('colours a closed pull request red', async () => {
  assert.deepEqual(await toneFor({ state: 'CLOSED', isDraft: false }), ['danger'])
})

test('greys the button when gh cannot read the pull request', async () => {
  assert.deepEqual(await toneFor(null), ['neutral'])
})

test('greys the button and names the problem when the workspace has no pull request', async () => {
  const { focus, updates } = await mountWithStates({})
  await focus('none')
  assert.deepEqual(updates(), [{ id: 'open', tone: 'neutral', icon: 'open-external', tooltip: 'No pull request for feat-x.' }])
})

test('marks a merged pull request with a check icon', async () => {
  const { focus, updates } = await mountWithStates({ [urlOf('a')]: { state: 'MERGED', isDraft: false } })
  await focus('a')
  assert.equal(updates()[0].icon, 'check')
})

test('puts the usual icon back after leaving a merged pull request', async () => {
  const { focus, updates } = await mountWithStates({
    [urlOf('a')]: { state: 'MERGED', isDraft: false },
    [urlOf('b')]: { state: 'OPEN', isDraft: false },
  })
  await focus('a')
  await focus('b')
  assert.deepEqual(
    updates().map(({ icon }) => icon),
    ['check', 'open-external'],
  )
})

test('names the state in the tooltip', async () => {
  const { focus, updates } = await mountWithStates({ [urlOf('a')]: { state: 'MERGED', isDraft: false } })
  await focus('a')
  assert.equal(updates()[0].tooltip, "Merged pull request: open it in Orca's browser (⌘⌥P)")
})

test('skips the lookup when only the terminals of the focused workspace change', async () => {
  const { focus, updates } = await mountWithStates({ [urlOf('a')]: { state: 'OPEN', isDraft: false } })
  await focus('a')
  await focus('a')
  assert.equal(updates().length, 1)
})

test('keeps the newer workspace when an older lookup answers late', async () => {
  let answerSlow: (state: PullRequestState) => void = () => {}
  const slow = new Promise<PullRequestState>((resolve) => (answerSlow = resolve))
  const { focus, updates } = await mountWithStates({ [urlOf('a')]: slow, [urlOf('b')]: { state: 'OPEN', isDraft: false } })
  const leaving = focus('a')
  await focus('b')
  answerSlow({ state: 'MERGED', isDraft: false })
  await leaving
  assert.deepEqual(
    updates().map(({ tone }) => tone),
    ['success'],
  )
})
