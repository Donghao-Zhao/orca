import { afterEach, describe, expect, it, vi } from 'vitest'
import type { AntigravityAccountState } from '../../../../../shared/agent-accounts/antigravity/antigravity-account-types'
import type { OrcaRuntimeService } from '../../../orca-runtime'

const mocks = vi.hoisted(() => ({
  signIn: vi.fn<() => Promise<'signedIn' | 'signedOut' | 'unknown' | 'notInstalled'>>(),
  unified: vi.fn<() => Promise<boolean | null>>(),
  acpInput: vi.fn(),
  launchEnv: vi.fn<() => Promise<NodeJS.ProcessEnv>>()
}))

vi.mock('../../../agent-session/launch/structured-agent-launch-support', () => ({
  resolveHostStructuredAgentLaunchEnvironment: mocks.launchEnv
}))

vi.mock('../../../../acp/launch/acp-launch-command', () => ({
  acpHostBackendInput: mocks.acpInput
}))

vi.mock('../../../../orca-profiles/profile-storage-paths', () => ({
  getProfileUserDataPath: () => '/tmp/profile-user-data'
}))

vi.mock('../../../../antigravity/antigravity-chat-route', async (original) => ({
  ...(await original<object>()),
  antigravityAgySignIn: mocks.signIn,
  antigravityAgyUnifiedLogin: mocks.unified
}))

const { withAntigravityChatBackend } = await import('./antigravity-chat-backend')

const emptyState: AntigravityAccountState = {
  accounts: [],
  activeAccountId: null,
  selectedAccountId: null,
  currentAccount: null
}

function makeRuntime(antigravityChatAuth?: unknown): OrcaRuntimeService {
  // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: withAntigravityChatBackend only reads settings from the runtime store.
  return {
    requireStore: () => ({
      getSettings: () => (antigravityChatAuth ? { antigravityChatAuth } : {})
    })
  } as unknown as OrcaRuntimeService
}

describe('withAntigravityChatBackend', () => {
  afterEach(() => {
    vi.useRealTimers()
    vi.clearAllMocks()
  })

  it('reports agyUnifiedLogin while the chat check is still running', async () => {
    vi.useFakeTimers()
    mocks.launchEnv.mockResolvedValue({ HOME: '/Users/tester' })
    mocks.acpInput.mockResolvedValue({
      command: '/usr/local/bin/agy',
      env: { HOME: '/Users/tester' },
      envToDelete: [],
      stateDirectory: '/tmp/state',
      settings: {},
      startsProgram: true
    })
    mocks.signIn.mockReturnValue(new Promise(() => {}))
    mocks.unified.mockResolvedValue(true)

    const pending = withAntigravityChatBackend(makeRuntime(), { runtime: 'host' }, emptyState)
    await vi.advanceTimersByTimeAsync(1_600)
    const result = await pending

    expect(result).toMatchObject({
      agyInstalled: true,
      agyUnifiedLogin: true
    })
    expect(result.chatUsesAgy).toBeUndefined()
    expect(result.chatAgySignedOut).toBeUndefined()
  })

  it('reports agyUnifiedLogin when chats use a Gemini API key', async () => {
    mocks.launchEnv.mockResolvedValue({ HOME: '/Users/tester' })
    mocks.acpInput.mockResolvedValue({
      command: '/usr/local/bin/agy',
      env: { HOME: '/Users/tester' },
      envToDelete: [],
      stateDirectory: '/tmp/state',
      settings: { antigravityChatAuth: { method: 'gemini-api-key' } },
      startsProgram: true
    })
    mocks.unified.mockResolvedValue(true)

    const result = await withAntigravityChatBackend(
      makeRuntime({ method: 'gemini-api-key' }),
      { runtime: 'host' },
      emptyState
    )

    expect(result).toMatchObject({
      agyInstalled: true,
      agyUnifiedLogin: true,
      chatUsesAgy: false,
      chatAgySignedOut: false,
      chatKeyOnAgy: true
    })
    expect(mocks.signIn).not.toHaveBeenCalled()
  })

  it('reports agyUnifiedLogin when the chat check returns unknown', async () => {
    mocks.launchEnv.mockResolvedValue({ HOME: '/Users/tester' })
    mocks.acpInput.mockResolvedValue({
      command: '/usr/local/bin/agy',
      env: { HOME: '/Users/tester' },
      envToDelete: [],
      stateDirectory: '/tmp/state',
      settings: {},
      startsProgram: true
    })
    mocks.signIn.mockResolvedValue('unknown')
    mocks.unified.mockResolvedValue(true)

    const result = await withAntigravityChatBackend(makeRuntime(), { runtime: 'host' }, emptyState)

    expect(result).toMatchObject({
      agyInstalled: true,
      agyUnifiedLogin: true,
      chatUsesAgy: false,
      chatAgySignedOut: false
    })
  })

  it('omits agyUnifiedLogin when signed out and skips the check when a legacy login exists', async () => {
    mocks.launchEnv.mockResolvedValue({ HOME: '/Users/tester' })
    mocks.acpInput.mockResolvedValue({
      command: '/usr/local/bin/agy',
      env: { HOME: '/Users/tester' },
      envToDelete: [],
      stateDirectory: '/tmp/state',
      settings: {},
      startsProgram: true
    })
    mocks.signIn.mockResolvedValue('signedOut')
    mocks.unified.mockResolvedValue(false)

    const signedOut = await withAntigravityChatBackend(
      makeRuntime(),
      { runtime: 'host' },
      emptyState
    )
    expect(signedOut.agyUnifiedLogin).toBeUndefined()
    expect(signedOut.chatAgySignedOut).toBe(true)

    mocks.unified.mockClear()
    const withLegacy = await withAntigravityChatBackend(
      makeRuntime(),
      { runtime: 'host' },
      {
        ...emptyState,
        currentAccount: {
          email: 'user@example.test',
          subject: 'sub',
          authMethod: 'consumer',
          identityKnown: true
        }
      }
    )
    expect(mocks.unified).not.toHaveBeenCalled()
    expect(withLegacy.agyUnifiedLogin).toBeUndefined()
  })
})
