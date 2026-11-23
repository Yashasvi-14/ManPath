/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { COUNTRY_OPTIONS } from '@/lib/options'

describe('country options', () => {
  it('match the backend model artifact', () => {
    const artifact = resolve(process.cwd(), '../ml/artifacts/country_groups.json')
    const { top_countries } = JSON.parse(readFileSync(artifact, 'utf-8')) as { top_countries: string[] }
    expect([...COUNTRY_OPTIONS].sort()).toEqual([...top_countries].sort())
  })
})
