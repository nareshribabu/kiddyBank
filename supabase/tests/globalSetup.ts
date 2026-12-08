import { execFileSync } from 'node:child_process'
import type { TestProject } from 'vitest/node'

interface LocalStatus {
  API_URL: string
  ANON_KEY: string
  DB_URL: string
}

declare module 'vitest' {
  export interface ProvidedContext {
    apiUrl: string
    anonKey: string
    dbUrl: string
  }
}

/** Reads the running local stack's URLs and keys so tests never hard-code them. */
export default function setup(project: TestProject) {
  const output = execFileSync('npx', ['supabase', 'status', '-o', 'json'], {
    encoding: 'utf8',
    shell: true,
  })
  const status = JSON.parse(output) as LocalStatus
  project.provide('apiUrl', status.API_URL)
  project.provide('anonKey', status.ANON_KEY)
  project.provide('dbUrl', status.DB_URL)
}
