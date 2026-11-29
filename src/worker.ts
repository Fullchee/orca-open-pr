import { execFile } from 'node:child_process'
import type { Activate } from 'orca/worker'
import { findPullRequest, orcaCliPath, type FindPullRequest, type RunOrca } from './pull-request.ts'

export type Deps = { runOrca: RunOrca; findByBranch: FindPullRequest }

/** Opens the URL in a browser tab of the workspace, brought to the front; resolves with the CLI's error, if any. */
async function openInOrcaBrowser(runOrca: RunOrca, workspaceId: string, url: string): Promise<string | null> {
  const answer = JSON.parse(await runOrca(['tab', 'create', '--url', url, '--worktree', workspaceId, '--focus', '--json'])) as
    | { ok: true }
    | { ok: false; error: { message: string } }
  return answer.ok ? null : answer.error.message
}

export function createActivate({ runOrca, findByBranch }: Deps): Activate {
  return (orca) => {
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
})
