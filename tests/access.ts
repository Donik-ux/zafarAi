import { type Page } from 'playwright'
import { randomUUID } from 'node:crypto'
export async function testAccount(page: Page) {
  if (!(await page.locator('.accessModes').count())) return
  const login = process.env.VERTEX_TEST_LOGIN,
    password = process.env.VERTEX_TEST_PASSWORD
  const create = !login && process.env.VERTEX_ISOLATED_TEST === '1'
  if (!create && (!login || !password))
    throw Error(
      'Provide VERTEX_TEST_LOGIN and VERTEX_TEST_PASSWORD or use VERTEX_ISOLATED_TEST=1 on an isolated instance.',
    )
  const pass = password || randomUUID()
  if (create) {
    await page.locator('.accessModes button').last().click()
    await page.locator('[name=name]').fill('Demo')
    await page.locator('[name=repeat]').fill(pass)
  }
  await page.locator('input[name=login]').fill(login || 'test_' + randomUUID().slice(0, 8))
  await page.locator('input[name=password]').fill(pass)
  await page.locator('.access form .primary').click()
  await page.locator('.model').waitFor({ state: 'attached', timeout: 10000 })
}
