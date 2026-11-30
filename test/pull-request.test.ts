import { assert, test } from 'orca/testing'
import { findPullRequest, NO_WORKSPACE, orcaCliPath } from '../src/pull-request.ts'

const PR_URL = 'https://github.com/o/r/pull/7'

type WorktreeFields = { linkedPR?: number | null; linkedItems?: unknown[]; branch?: string | null }

async function lookUp({ worktree = {} as WorktreeFields, branchUrl = null as string | null, cliError = '' }) {
  const ghPaths: string[] = []
  const orcaArgs: string[][] = []
  const runOrca = async (args: string[]) => {
    orcaArgs.push(args)
    if (cliError) return JSON.stringify({ ok: false, error: { message: cliError } })
    const result = { worktree: { path: '/repo/wt', branch: 'refs/heads/feat-x', linkedPR: null, linkedItems: [], ...worktree } }
    return JSON.stringify({ ok: true, result })
  }
  const lookup = await findPullRequest('identity:w', runOrca, async (path) => (ghPaths.push(path), branchUrl))
  return { lookup, ghPaths, orcaArgs }
}

test('finds the pull request Orca linked to the workspace without asking gh', async () => {
  const linkedItems = [
    { provider: 'github', type: 'pr', number: 3, url: 'https://github.com/o/r/pull/3' },
    { provider: 'github', type: 'pr', number: 7, url: PR_URL },
  ]
  const { lookup, ghPaths, orcaArgs } = await lookUp({ worktree: { linkedPR: 7, linkedItems } })
  assert.deepEqual(lookup, { url: PR_URL })
  assert.deepEqual(ghPaths, [])
  assert.deepEqual(orcaArgs, [['worktree', 'show', '--worktree', 'identity:w', '--json']])
})

test('ignores a pull request an agent only mentioned and asks gh for the branch', async () => {
  const linkedItems = [{ provider: 'github', type: 'pr', number: 3, url: 'https://github.com/o/r/pull/3' }]
  const { lookup, ghPaths } = await lookUp({ worktree: { linkedPR: null, linkedItems }, branchUrl: PR_URL })
  assert.deepEqual(ghPaths, ['/repo/wt'])
  assert.deepEqual(lookup, { url: PR_URL })
})

test('names the branch when it has no pull request', async () => {
  const { lookup } = await lookUp({})
  assert.deepEqual(lookup, { problem: 'No pull request for feat-x.' })
})

test('says so when the workspace has no branch', async () => {
  const { lookup } = await lookUp({ worktree: { branch: null } })
  assert.deepEqual(lookup, { problem: 'This workspace has no branch.' })
})

test('says so when no workspace is focused', async () => {
  const runOrca = async () => assert.fail('asked Orca about no workspace')
  assert.deepEqual(await findPullRequest(undefined, runOrca, async () => null), { problem: NO_WORKSPACE })
})

test('passes on the error the orca CLI reports', async () => {
  const { lookup } = await lookUp({ cliError: 'No worktree matches identity:w' })
  assert.deepEqual(lookup, { problem: 'No worktree matches identity:w' })
})

test('finds the orca CLI inside the app bundle, else on PATH', () => {
  assert.equal(orcaCliPath('/Applications/Orca.app/Contents/MacOS/Orca'), '/Applications/Orca.app/Contents/Resources/bin/orca')
  assert.equal(orcaCliPath('/usr/local/bin/node'), 'orca')
})
