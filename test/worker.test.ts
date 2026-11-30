import { assert, mockHost, mountWorker, test } from 'orca/testing'
import { createActivate } from '../src/worker.ts'

test('shows the Source Control sidebar', async () => {
  const noWorkspace = async () => JSON.stringify({ ok: false, error: { message: 'unused' } })
  const worker = await mountWorker(
    { default: createActivate({ runOrca: noWorkspace, findByBranch: async () => null, readState: async () => null }) },
    { host: mockHost({ results: { 'commands.run': { ran: true }, 'statusBar.update': { ok: true } } }) },
  )
  await worker.command('open-pr.open')
  assert.deepEqual(worker.host.callsOf('commands.run'), [{ action: 'sidebar.sourceControl.toggle' }])
})
