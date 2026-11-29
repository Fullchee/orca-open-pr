import { assert, mockHost, mountWorker, test } from 'orca/testing'
import { NO_WORKSPACE, orcaCliPath } from '../src/pull-request.ts'
import { createActivate } from '../src/worker.ts'

const focused = { workspaceId: 'identity:w', branch: 'feat-x', displayName: 'feat-x', terminals: [] }
const PR_URL = 'https://github.com/o/r/pull/7'

type WorktreeFields = { linkedPR?: number | null; linkedItems?: unknown[]; branch?: string | null }

async function mount({
  context = focused as unknown,
  worktree = {} as WorktreeFields,
  branchUrl = null as string | null,
  cliError = '',
  tabError = '',
}) {
  const opened: string[] = []
  const ghPaths: string[] = []
  const orcaArgs: string[][] = []
  const runOrca = async (args: string[]) => {
    if (args[0] === 'tab') {
      opened.push(args[3])
      assert.deepEqual(args, ['tab', 'create', '--url', args[3], '--worktree', 'identity:w', '--focus', '--json'])
      return JSON.stringify(tabError ? { ok: false, error: { message: tabError } } : { ok: true, result: {} })
    }
    orcaArgs.push(args)
    if (cliError) return JSON.stringify({ ok: false, error: { message: cliError } })
    const result = { worktree: { path: '/repo/wt', branch: 'refs/heads/feat-x', linkedPR: null, linkedItems: [], ...worktree } }
    return JSON.stringify({ ok: true, result })
  }
  const worker = await mountWorker(
    {
      default: createActivate({
        runOrca,
        findByBranch: async (path) => (ghPaths.push(path), branchUrl),
        readState: async () => null,
      }),
    },
    {
      host: mockHost({
        results: { 'workspace.readContext': context, 'notifications.show': { delivered: true }, 'statusBar.update': { ok: true } },
      }),
    },
  )
  // Starting the worker paints the status bar for the focused workspace; count only the command's calls.
  while (worker.host.callsOf('statusBar.update').length === 0) await new Promise((resolve) => setImmediate(resolve))
  orcaArgs.length = 0
  ghPaths.length = 0
  await worker.command('open-pr.open')
  const notes = worker.host.callsOf('notifications.show') as { body: string }[]
  return { opened, ghPaths, orcaArgs, notes: notes.map((note) => note.body) }
}

test('opens the pull request Orca linked to the workspace in its browser without asking gh', async () => {
  const linkedItems = [
    { provider: 'github', type: 'pr', number: 3, url: 'https://github.com/o/r/pull/3' },
    { provider: 'github', type: 'pr', number: 7, url: PR_URL },
  ]
  const { opened, ghPaths, orcaArgs } = await mount({ worktree: { linkedPR: 7, linkedItems } })
  assert.deepEqual(opened, [PR_URL])
  assert.deepEqual(ghPaths, [])
  assert.deepEqual(orcaArgs, [['worktree', 'show', '--worktree', 'identity:w', '--json']])
})

test('ignores a pull request an agent only mentioned and asks gh for the branch', async () => {
  const linkedItems = [{ provider: 'github', type: 'pr', number: 3, url: 'https://github.com/o/r/pull/3' }]
  const { opened, ghPaths } = await mount({ worktree: { linkedPR: null, linkedItems }, branchUrl: PR_URL })
  assert.deepEqual(ghPaths, ['/repo/wt'])
  assert.deepEqual(opened, [PR_URL])
})

test('shows the error when Orca cannot open the browser tab', async () => {
  const { opened, notes } = await mount({ branchUrl: PR_URL, tabError: 'No desktop shows this host' })
  assert.deepEqual(opened, [PR_URL])
  assert.deepEqual(notes, ['No desktop shows this host'])
})

test('names the branch when it has no pull request', async () => {
  const { opened, notes } = await mount({})
  assert.deepEqual(opened, [])
  assert.deepEqual(notes, ['No pull request for feat-x.'])
})

test('says so when the workspace has no branch', async () => {
  const { notes } = await mount({ worktree: { branch: null } })
  assert.deepEqual(notes, ['This workspace has no branch.'])
})

test('says so when no workspace is focused', async () => {
  const { opened, orcaArgs, notes } = await mount({ context: null })
  assert.deepEqual(opened, [])
  assert.deepEqual(orcaArgs, [])
  assert.deepEqual(notes, [NO_WORKSPACE])
})

test('shows the error the orca CLI reports', async () => {
  const { notes } = await mount({ cliError: 'No worktree matches identity:w' })
  assert.deepEqual(notes, ['No worktree matches identity:w'])
})

test('finds the orca CLI inside the app bundle, else on PATH', () => {
  assert.equal(orcaCliPath('/Applications/Orca.app/Contents/MacOS/Orca'), '/Applications/Orca.app/Contents/Resources/bin/orca')
  assert.equal(orcaCliPath('/usr/local/bin/node'), 'orca')
})
