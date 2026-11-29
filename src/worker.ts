import { execFile } from 'node:child_process'
import type { Activate } from 'orca/worker'
import { findPullRequest, orcaCliPath, type FindPullRequest, type RunOrca } from './pull-request.ts'
import { lookOf, type PullRequestState, type ReadState } from './status-bar.ts'

export type Deps = { runOrca: RunOrca; findByBranch: FindPullRequest; readState: ReadState }

// A pull request merges or leaves draft while its workspace stays focused, so the button re-checks it.
const REFRESH_MS = 60_000

/** Opens the URL in a browser tab of the workspace, brought to the front; resolves with the CLI's error, if any. */
async function openInOrcaBrowser(runOrca: RunOrca, workspaceId: string, url: string): Promise<string | null> {
  const answer = JSON.parse(await runOrca(['tab', 'create', '--url', url, '--worktree', workspaceId, '--focus', '--json'])) as
    | { ok: true }
    | { ok: false; error: { message: string } }
  return answer.ok ? null : answer.error.message
}

export function createActivate({ runOrca, findByBranch, readState }: Deps): Activate {
  return (orca) => {
    let latestRefresh = 0
    const refresh = async (workspaceId: string | undefined) => {
      const thisRefresh = ++latestRefresh
      const look = await lookOf(await findPullRequest(workspaceId, runOrca, findByBranch), readState)
      // A slow lookup for a workspace the person already left must not repaint the button.
      if (thisRefresh === latestRefresh) await orca.host.call('statusBar.update', { id: 'open', ...look })
    }
    const refreshLogged = (workspaceId: string | undefined) => refresh(workspaceId).catch((error) => orca.log(`Refresh failed: ${error}`))

    // undefined until the first event; null when no workspace is focused.
    let shown: string | null | undefined
    orca.events.on('workspace.changed', ({ context }) => {
      const workspaceId = context?.workspaceId ?? null
      // The event also fires when terminals open, close or get renamed.
      if (workspaceId === shown) return
      shown = workspaceId
      return refreshLogged(workspaceId ?? undefined)
    })
    setInterval(() => void refreshLogged(shown ?? undefined), REFRESH_MS).unref()

    orca.commands.register('open-pr.open', async () => {
      // The worker runs from `/`, so the CLI's `--worktree active` can't find the workspace.
      const workspaceId = (await orca.host.call('workspace.readContext', {}))?.workspaceId
      const lookup = await findPullRequest(workspaceId, runOrca, findByBranch)
      const problem = 'url' in lookup ? await openInOrcaBrowser(runOrca, workspaceId!, lookup.url) : lookup.problem
      if (problem) await orca.host.call('notifications.show', { title: 'Open pull request', body: problem })
    })
  }
}

const run = (file: string, args: string[], cwd?: string) =>
  new Promise<string>((resolve, reject) =>
    execFile(
      file,
      args,
      // Orca starts the worker without the login shell's PATH, so Homebrew's `gh` is missing from it.
      { cwd, env: { ...process.env, PATH: `/opt/homebrew/bin:/usr/local/bin:${process.env.PATH ?? ''}` } },
      (error, stdout) => (error && !stdout ? reject(error) : resolve(stdout)),
    ),
  )

const orcaCli = orcaCliPath(process.execPath)

export default createActivate({
  // The CLI exits 1 on a failed lookup but still prints its JSON answer, which names the error.
  runOrca: (args) => run(orcaCli, args),
  findByBranch: async (worktreePath) => {
    try {
      return (await run('gh', ['pr', 'view', '--json', 'url', '--jq', '.url'], worktreePath)).trim() || null
    } catch {
      return null
    }
  },
  readState: async (url) => {
    try {
      return JSON.parse(await run('gh', ['pr', 'view', url, '--json', 'state,isDraft'])) as PullRequestState
    } catch {
      return null
    }
  },
})
