import {testAccount} from './access'
import { chromium } from 'playwright'
import { existsSync } from 'node:fs'
import assert from 'node:assert/strict'

async function verify() {
  const origin = process.env.TEST_URL || 'http://127.0.0.1:3184'
  assert.match(origin, /^http:\/\/(localhost|127\.0\.0\.1):\d+$/)
  const api = origin + '/api/local'
  const config = await (await fetch(origin + '/api/account')).json()
  assert(config.local === true && config.config.models.length === 4)
  const model = config.config.models[0].id
  const payload = { text: 'Answer with a number only. 26 + 17 = ?', mode: 'chat', model, lang: 'en' }
  for (const [testOrigin, testModel, code] of [
    ['https://example.org', model, 403],
    [origin, 'gpt-6-luna', 400],
  ] as const) {
    const r = await fetch(api, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', origin: testOrigin, 'x-vertex-local': '1' },
      body: JSON.stringify({ ...payload, model: testModel }),
    })
    assert.equal(r.status, code)
  }
  const chrome = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
  const browser = await chromium.launch({
    headless: true,
    ...(existsSync(chrome) ? { executablePath: chrome } : {}),
  })
  try {
    const page = await browser.newPage({
      viewport: { width: 1280, height: 800 },
      reducedMotion: 'reduce',
    })
    const remote: string[] = []
    await page.route('**/*', (r) => {
      if (new URL(r.request().url()).origin === origin) return r.continue()
      remote.push(new URL(r.request().url()).origin)
      return r.abort()
    })
    await page.goto(origin, { waitUntil: 'networkidle' })
    await testAccount(page)
    const input = page.locator('textarea')
    const prompt = 'Faqat raqam bilan javob bering. 26 + 17 = ?'
    await input.fill(prompt)
    const sent = page.waitForResponse((r) => r.url() === api, { timeout: 120000 })
    await input.press('Enter')
    const response = await sent
    assert(response.ok())
    const stream = (await response.text())
      .trim()
      .split('\n')
      .map((l) => JSON.parse(l))
    assert(stream.some((event) => event.delta) && stream.at(-1).done, stream.at(-1).error)
    const answer = stream.at(-1).text
    console.log('Local answer:', answer.slice(0, 100))
    assert.match(answer, /43/)
    await page.locator('.assistantMsg').waitFor({ timeout: 15000 })
    await page.locator('.chatRow').first().waitFor({ timeout: 10000 })
    await page.reload({ waitUntil: 'networkidle' })
    await page.locator('.chatRow button').first().click({ timeout: 10000 })
    await page.locator('.assistantMsg').waitFor({ timeout: 10000 })
    assert.match(await page.locator('.assistantMsg').innerText(), /43/)
    assert.deepEqual(remote, [])
    console.log('Local model, stream, browser history, origin and model restrictions passed')
  } finally {
    await browser.close()
  }
}
verify().catch((err) => {
  console.error(err)
  process.exitCode = 1
})
