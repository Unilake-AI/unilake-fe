import { NextResponse } from 'next/server'

import { API_BASE_URL } from '@/api/api'
import { buildMockLoginResponse, findMockAccount } from '@/api/mock/auth'

export async function login(request: Request) {
  try {
    const contentType = request.headers.get('content-type') ?? ''

    if (process.env.NEXT_PUBLIC_MOCK_API === 'true') {
      let username = 'data_admin'
      if (contentType.includes('application/json')) {
        const jsonBody = (await request.json().catch(() => ({}))) as Record<string, unknown>
        if (typeof jsonBody.username === 'string' && jsonBody.username.trim()) {
          username = jsonBody.username.trim()
        }
      } else {
        const form = await request.formData().catch(() => null)
        const val = form?.get('username')
        if (typeof val === 'string' && val.trim()) username = val.trim()
      }
      const mock = buildMockLoginResponse(findMockAccount(username))
      const response = NextResponse.json({ ok: true, ...mock })
      response.cookies.set('access_token', mock.access_token, {
        httpOnly: true,
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production',
        path: '/',
        maxAge: 60 * 60 * 24,
      })
      return response
    }

    const apiBase = API_BASE_URL

    let res: Response
    if (contentType.includes('application/json')) {
      const jsonBody = (await request.json()) as Record<string, unknown>
      res = await fetch(`${apiBase}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(jsonBody),
      })
    } else {
      const body = await request.formData()
      res = await fetch(`${apiBase}/auth/login`, {
        method: 'POST',
        body,
      })
    }

    if (!res.ok) {
      const err = (await res
        .json()
        .catch(() => ({ detail: 'Đăng nhập không thành công' }))) as Record<string, unknown>
      return NextResponse.json(err, { status: res.status })
    }

    const data = (await res.json()) as { access_token: string }
    const response = NextResponse.json({ ok: true, access_token: data.access_token })

    response.cookies.set('access_token', data.access_token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: 60 * 60 * 24,
    })

    return response
  } catch {
    return NextResponse.json(
      {
        detail: 'Không thể đăng nhập lúc này. Vui lòng thử lại sau.',
      },
      { status: 500 }
    )
  }
}
