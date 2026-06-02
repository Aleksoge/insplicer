import { describe, it, expect } from 'vitest'
import { buildAuthUrl, emailFromIdToken } from './oauth'

describe('buildAuthUrl', () => {
  const url = buildAuthUrl({
    clientId: 'cid.apps.googleusercontent.com',
    redirectUri: 'http://127.0.0.1:5123',
    codeChallenge: 'chal',
    state: 'st',
  })

  it('содержит ключевые OAuth-параметры', () => {
    expect(url).toContain('client_id=cid.apps.googleusercontent.com')
    expect(url).toContain('code_challenge=chal')
    expect(url).toContain('code_challenge_method=S256')
    expect(url).toContain('access_type=offline')
    expect(url).toContain('response_type=code')
  })
  it('запрашивает scope drive.file', () => {
    expect(decodeURIComponent(url)).toContain('https://www.googleapis.com/auth/drive.file')
  })
})

describe('emailFromIdToken', () => {
  it('достаёт email из payload JWT', () => {
    const payload = Buffer.from(JSON.stringify({ email: 'user@example.com' })).toString('base64')
    expect(emailFromIdToken(`header.${payload}.sig`)).toBe('user@example.com')
  })
  it('без токена или битый → undefined', () => {
    expect(emailFromIdToken(undefined)).toBeUndefined()
    expect(emailFromIdToken('garbage')).toBeUndefined()
  })
})
