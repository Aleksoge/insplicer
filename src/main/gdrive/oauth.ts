import { createServer } from 'node:http'
import { createHash, randomBytes } from 'node:crypto'

const AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth'
const TOKEN_URL = 'https://oauth2.googleapis.com/token'
export const SCOPE = 'openid email https://www.googleapis.com/auth/drive.file'

export interface Tokens {
  accessToken: string
  refreshToken?: string
  expiresAt: number
  email?: string
}

function b64url(buf: Buffer): string {
  return buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

export function buildAuthUrl(opts: {
  clientId: string
  redirectUri: string
  codeChallenge: string
  state: string
}): string {
  const p = new URLSearchParams({
    client_id: opts.clientId,
    redirect_uri: opts.redirectUri,
    response_type: 'code',
    scope: SCOPE,
    access_type: 'offline',
    prompt: 'consent',
    code_challenge: opts.codeChallenge,
    code_challenge_method: 'S256',
    state: opts.state,
  })
  return `${AUTH_URL}?${p.toString()}`
}

export function emailFromIdToken(idToken?: string): string | undefined {
  if (!idToken) return undefined
  const part = idToken.split('.')[1]
  if (!part) return undefined
  try {
    const json = JSON.parse(Buffer.from(part, 'base64').toString('utf8')) as { email?: string }
    return json.email
  } catch {
    return undefined
  }
}

interface TokenResponse {
  access_token: string
  refresh_token?: string
  expires_in: number
  id_token?: string
  error?: string
  error_description?: string
}

/** OAuth 2.0 для десктопа: открываем браузер на согласие, ловим код на loopback. */
export function signInLoopback(clientId: string, clientSecret: string): Promise<Tokens> {
  const verifier = b64url(randomBytes(32))
  const challenge = b64url(createHash('sha256').update(verifier).digest())
  const state = b64url(randomBytes(16))

  return new Promise<Tokens>((resolve, reject) => {
    let redirectUri = ''
    let settled = false
    const done = (fn: () => void): void => {
      if (settled) return
      settled = true
      fn()
    }

    const server = createServer((req, res) => {
      void (async () => {
        const url = new URL(req.url ?? '/', 'http://127.0.0.1')
        const code = url.searchParams.get('code')
        const st = url.searchParams.get('state')
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
        res.end(
          '<!doctype html><meta charset="utf-8"><body style="font-family:system-ui;background:#0e0f12;color:#e7e9ee;display:grid;place-content:center;height:100vh;margin:0"><h2>Готово — можно вернуться в Insplicer.</h2></body>',
        )
        if (!code || st !== state) {
          done(() => {
            server.close()
            reject(new Error('Авторизация отклонена'))
          })
          return
        }
        try {
          const body = new URLSearchParams({
            code,
            client_id: clientId,
            client_secret: clientSecret,
            redirect_uri: redirectUri,
            grant_type: 'authorization_code',
            code_verifier: verifier,
          })
          const r = await fetch(TOKEN_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body,
          })
          const j = (await r.json()) as TokenResponse
          if (!r.ok) throw new Error(j.error_description || j.error || 'Ошибка обмена токена')
          done(() => {
            server.close()
            resolve({
              accessToken: j.access_token,
              refreshToken: j.refresh_token,
              expiresAt: Date.now() + j.expires_in * 1000,
              email: emailFromIdToken(j.id_token),
            })
          })
        } catch (e) {
          done(() => {
            server.close()
            reject(e instanceof Error ? e : new Error(String(e)))
          })
        }
      })()
    })

    server.on('error', (e) => done(() => reject(e)))
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address()
      const port = typeof addr === 'object' && addr ? addr.port : 0
      redirectUri = `http://127.0.0.1:${port}`
      void import('electron').then(({ shell }) =>
        shell.openExternal(buildAuthUrl({ clientId, redirectUri, codeChallenge: challenge, state })),
      )
    })
    setTimeout(
      () =>
        done(() => {
          try {
            server.close()
          } catch {
            /* */
          }
          reject(new Error('Время ожидания входа истекло'))
        }),
      180_000,
    )
  })
}

export async function refreshTokens(clientId: string, clientSecret: string, refreshToken: string): Promise<Tokens> {
  const body = new URLSearchParams({
    client_id: clientId,
    client_secret: clientSecret,
    refresh_token: refreshToken,
    grant_type: 'refresh_token',
  })
  const r = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  })
  const j = (await r.json()) as TokenResponse
  if (!r.ok) throw new Error(j.error_description || j.error || 'Ошибка обновления токена')
  return {
    accessToken: j.access_token,
    refreshToken,
    expiresAt: Date.now() + j.expires_in * 1000,
    email: emailFromIdToken(j.id_token),
  }
}
