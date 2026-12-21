import type { H3Event } from 'h3'

export function getCountryCode(event: H3Event): string {
  const code = (getRouterParam(event, 'code') ?? '').toUpperCase()
  if (!/^[A-Z]{2}$/.test(code)) {
    throw createError({ statusCode: 400, statusMessage: 'Code pays invalide (2 lettres attendues)' })
  }
  return code
}
