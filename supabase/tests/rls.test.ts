import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { anonymousClient, signUpParent, withAdminDb, type Parent } from './helpers.ts'

const tables = ['families', 'parents', 'kid_profiles'] as const

let parentA: Parent
let parentB: Parent
let kidA: string
let kidB: string

async function addKid(parent: Parent, name: string): Promise<string> {
  const { data, error } = await parent.client
    .from('kid_profiles')
    .insert({ family_id: parent.familyId, name, avatar_id: 'boy-light' })
    .select('id')
    .single()
  if (error) throw new Error(`could not add kid: ${error.message}`)
  return data.id
}

async function kidNameInDb(kidId: string): Promise<string | undefined> {
  return withAdminDb(async (db) => {
    const result = await db.query('select name from public.kid_profiles where id = $1', [kidId])
    return result.rows[0]?.name
  })
}

beforeAll(async () => {
  parentA = await signUpParent('alice')
  parentB = await signUpParent('bob')
  kidA = await addKid(parentA, 'Theo')
  kidB = await addKid(parentB, 'Maya')
})

afterAll(async () => {
  await withAdminDb(async (db) => {
    const familyIds = [parentA.familyId, parentB.familyId]
    await db.query('delete from auth.users where id = any($1)', [[parentA.userId, parentB.userId]])
    await db.query('delete from public.families where id = any($1)', [familyIds])
  })
})

describe('row-level security is enabled', () => {
  it('on every table in the public schema', async () => {
    const rows = await withAdminDb(async (db) => {
      const result = await db.query(
        `select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
         where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity`,
      )
      return result.rows
    })
    expect(rows).toEqual([])
  })
})

describe('table privileges are minimal', () => {
  async function grantsFor(role: string, view: 'table_privileges' | 'column_privileges'): Promise<string[]> {
    const target = view === 'column_privileges' ? "table_name || '.' || column_name" : 'table_name'
    return withAdminDb(async (db) => {
      const result = await db.query(
        `select ${target} || ':' || privilege_type as grant from information_schema.${view}
         where grantee = $1 and table_schema = 'public' order by 1`,
        [role],
      )
      return result.rows.map((row) => row.grant)
    })
  }

  it('anon has no privileges on any table or column', async () => {
    expect(await grantsFor('anon', 'table_privileges')).toEqual([])
    expect(await grantsFor('anon', 'column_privileges')).toEqual([])
  })

  it('authenticated has only whole-table SELECT, plus DELETE on kid profiles', async () => {
    expect(await grantsFor('authenticated', 'table_privileges')).toEqual([
      'families:SELECT',
      'kid_profiles:DELETE',
      'kid_profiles:SELECT',
      'parents:SELECT',
    ])
  })

  it('authenticated can write only the intended columns', async () => {
    const writes = (await grantsFor('authenticated', 'column_privileges')).filter(
      (grant) => !grant.endsWith(':SELECT') && !grant.endsWith(':REFERENCES'),
    )
    expect(writes).toEqual([
      'families.name:UPDATE',
      'kid_profiles.avatar_id:INSERT',
      'kid_profiles.avatar_id:UPDATE',
      'kid_profiles.family_id:INSERT',
      'kid_profiles.name:INSERT',
      'kid_profiles.name:UPDATE',
      'parents.display_name:UPDATE',
    ])
  })
})

describe('a parent reads only their own family', () => {
  it('sees only their own family, parents and kids', async () => {
    const families = await parentA.client.from('families').select('id')
    const parents = await parentA.client.from('parents').select('user_id')
    const kids = await parentA.client.from('kid_profiles').select('id')

    expect(families.data).toEqual([{ id: parentA.familyId }])
    expect(parents.data).toEqual([{ user_id: parentA.userId }])
    expect(kids.data).toEqual([{ id: kidA }])
  })

  it("cannot fetch the other family's kid by id", async () => {
    const { data } = await parentA.client.from('kid_profiles').select('id').eq('id', kidB)
    expect(data).toEqual([])
  })
})

describe("a parent cannot change another family's data", () => {
  it('cannot add a kid to the other family', async () => {
    const { error } = await parentA.client
      .from('kid_profiles')
      .insert({ family_id: parentB.familyId, name: 'Intruder', avatar_id: 'boy-light' })
    expect(error).not.toBeNull()
  })

  it("cannot update the other family's kid", async () => {
    const { data } = await parentA.client
      .from('kid_profiles')
      .update({ name: 'Hacked' })
      .eq('id', kidB)
      .select()
    expect(data).toEqual([])
    expect(await kidNameInDb(kidB)).toBe('Maya')
  })

  it("cannot delete the other family's kid", async () => {
    const { data } = await parentA.client.from('kid_profiles').delete().eq('id', kidB).select()
    expect(data).toEqual([])
    expect(await kidNameInDb(kidB)).toBe('Maya')
  })

  it('cannot move their own kid into the other family', async () => {
    const { error } = await parentA.client
      .from('kid_profiles')
      .update({ family_id: parentB.familyId })
      .eq('id', kidA)
    expect(error).not.toBeNull()
  })

  it("cannot rename the other family or edit the other parent", async () => {
    const family = await parentA.client
      .from('families')
      .update({ name: 'Hacked' })
      .eq('id', parentB.familyId)
      .select()
    const parent = await parentA.client
      .from('parents')
      .update({ display_name: 'Hacked' })
      .eq('user_id', parentB.userId)
      .select()
    expect(family.data).toEqual([])
    expect(parent.data).toEqual([])
  })

  it('cannot switch their own parent row to another family', async () => {
    const { error } = await parentA.client
      .from('parents')
      .update({ family_id: parentB.familyId })
      .eq('user_id', parentA.userId)
    expect(error).not.toBeNull()
  })
})

describe('a parent can still manage their own family', () => {
  it('renames their kid and their family', async () => {
    const kid = await parentA.client
      .from('kid_profiles')
      .update({ name: 'Theodore' })
      .eq('id', kidA)
      .select('name')
    const family = await parentA.client
      .from('families')
      .update({ name: 'Alice household' })
      .eq('id', parentA.familyId)
      .select('name')
    expect(kid.data).toEqual([{ name: 'Theodore' }])
    expect(family.data).toEqual([{ name: 'Alice household' }])
  })
})

describe('an anonymous visitor gets nothing', () => {
  it.each(tables)('cannot read %s', async (table) => {
    const { data, error } = await anonymousClient().from(table).select('*')
    expect(error).not.toBeNull()
    expect(data).toBeNull()
  })

  it('cannot create a family', async () => {
    const { error } = await anonymousClient().rpc('create_family', {
      family_name: 'Ghost',
      parent_name: 'Ghost',
    })
    expect(error).not.toBeNull()
  })
})

describe('database functions', () => {
  it('create_family refuses a user who already has a family', async () => {
    const { error } = await parentA.client.rpc('create_family', {
      family_name: 'Second',
      parent_name: 'Alice',
    })
    expect(error?.message).toContain('already belongs to a family')
  })

  it('the private helper cannot be called through the API', async () => {
    const { error } = await parentA.client.schema('private').rpc('current_family_id')
    expect(error).not.toBeNull()
  })
})
