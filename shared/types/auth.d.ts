declare module '#auth-utils' {
  interface User {
    id: string
    name: string
    email: string
    role: 'admin' | 'user'
    sessionVersion: number
    locale: 'fr' | 'en' | null
  }
}

export {}
