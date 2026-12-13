// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import type { AntigravityAccountState } from '../../../../../../shared/agent-accounts/antigravity/antigravity-account-types'
import type { AntigravityChatSignInControls } from '../../../provider-accounts/use-antigravity-chat-sign-in'
import { AntigravityAgyAccountRows } from './AntigravityAgyAccountRows'

afterEach(() => {
  cleanup()
})

function signInControls(): AntigravityChatSignInControls {
  // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: minimal test stub with only the controls AntigravityAgyAccountRows reads.
  return {
    ownFlow: false,
    alert: null,
    pending: false,
    signInDisabled: false,
    url: null,
    line: null,
    copy: { status: 'idle', copy: () => {} },
    copyLabel: 'Copy sign-in link',
    start: () => {},
    addAccount: () => {},
    cancel: () => {},
    send: () => {}
  } as unknown as AntigravityChatSignInControls
}

const baseState: AntigravityAccountState = {
  accounts: [],
  activeAccountId: null,
  selectedAccountId: null,
  currentAccount: null
}

function renderRows(state: AntigravityAccountState): void {
  render(
    <AntigravityAgyAccountRows
      state={state}
      error={null}
      busy={false}
      windowsHost={false}
      run={() => {}}
      signIn={signInControls()}
    />
  )
}

describe('AntigravityAgyAccountRows unified login card', () => {
  it.each([
    ['chat check still running', { ...baseState, agyUnifiedLogin: true as const }],
    [
      'chat check unknown',
      {
        ...baseState,
        agyUnifiedLogin: true as const,
        chatUsesAgy: false,
        chatAgySignedOut: false
      }
    ],
    [
      'chats use a Gemini API key',
      {
        ...baseState,
        agyUnifiedLogin: true as const,
        chatUsesAgy: false,
        chatAgySignedOut: false,
        chatKeyOnAgy: true
      }
    ],
    [
      'chat check confirmed signed in',
      {
        ...baseState,
        agyUnifiedLogin: true as const,
        chatUsesAgy: true,
        chatAgySignedOut: false
      }
    ]
  ])('shows agy is signed in without Sign in with Google when %s', (_label, state) => {
    renderRows(state)

    expect(screen.getByText('agy is signed in')).toBeTruthy()
    expect(
      screen.getByText('Signed in with agy login. Run agy login in a terminal to change accounts.')
    ).toBeTruthy()
    expect(screen.queryByText('Not signed in')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Sign in with Google' })).toBeNull()
  })

  it.each([
    [
      'unified login confirmed signed out',
      {
        ...baseState,
        agyUnifiedLogin: true as const,
        chatUsesAgy: false,
        chatAgySignedOut: true
      }
    ],
    ['truly signed out', { ...baseState, chatUsesAgy: false, chatAgySignedOut: true }],
    ['truly signed out with API key', { ...baseState, chatUsesAgy: false, chatKeyOnAgy: true }]
  ])('keeps Not signed in and Sign in with Google when %s', (_label, state) => {
    renderRows(state)

    expect(screen.getByText('Not signed in')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Sign in with Google' })).toBeTruthy()
    expect(screen.queryByText('agy is signed in')).toBeNull()
  })
})
