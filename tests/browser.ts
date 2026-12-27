import { testAccount } from './access'
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
async function main() {
  const chrome = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
  const b = await chromium.launch({
    headless: true,
    ...(existsSync(chrome) ? { executablePath: chrome } : {}),
  })
  try {
    for (const [width, height] of [
      [1440, 900],
      [1280, 720],
      [390, 844],
      [320, 600],
      [768, 1024],
    ]) {
      const page = await b.newPage({ viewport: { width, height }, reducedMotion: 'reduce' })
      const errors: string[] = []
      page.on('pageerror', (e) => errors.push(e.message))
      page.on('console', (m) => {
        if (m.type() === 'error') console.log(m.text().slice(0, 200))
      })
      await page.addInitScript(() => localStorage.setItem('vertex.lang', 'en'))
      await page.goto(process.env.TEST_URL || 'http://localhost:3000', { waitUntil: 'networkidle' })
      await testAccount(page)
      await page.waitForTimeout(850)
      if (process.env.CAPTURE)
        await page.screenshot({ path: process.env.CAPTURE + '/' + width + '.png' })
      assert.equal(await page.evaluate(() => document.body.scrollWidth <= innerWidth), true)
      const click = async (name: string) =>
        page
          .getByRole('button', { name, exact: true })
          .filter({ visible: true })
          .first()
          .click({ timeout: 3500 })
      const free = await page.getByRole('button', { name: 'Gemini 3.8 Flash', exact: true }).isVisible()
      const offline = await page.getByRole('button', { name: 'Qwen 3.5 2B', exact: true }).isVisible()
      if (offline) {
        assert.equal(await page.getByRole('button', { name: 'Upgrade' }).count(), 0)
        await click('Build a website')
        await click('Write code')
        assert.equal(await page.locator('.model').innerText(), 'Qwen 3.5 2B')
        await page.getByPlaceholder('What would you like to code?').fill('Local editor')
        await page.getByRole('button', { name: 'Write code' }).first().click()
      } else {
        if (free) {
          assert.equal(await page.getByRole('button', { name: 'Upgrade' }).count(), 0)
          await click('Build a website')
        } else {
          await click('GPT-6 Luna')
          await page.getByText('Anthropic', { exact: true }).click()
        }
        await click('Write code')
        await page.getByPlaceholder('What would you like to code?').fill('Check configuration')
        await click('Send')
        if (process.env.NO_KEYS)
          await page.getByText(/Missing server configuration/).waitFor({ timeout: 3000 })
        if (!free) {
          await click('Upgrade')
          await click('Annual')
          await click('Subscribe')
        } else if (process.env.NO_KEYS) {
          if (width <= 760) await page.locator('.toggleMobile').click()
          await page.locator('.profile button').first().click()
        }
        await page.getByText('Continue with Google').waitFor({ timeout: 3000 })
        await page.keyboard.press('Escape')
      }
      if (width <= 760) await page.locator('.toggleMobile').click()
      await click('Settings')
      await page.locator('dialog select').selectOption('ru')
      await page.getByText('Настройки', { exact: true }).waitFor({ timeout: 3000 })
      await page.locator('dialog select').selectOption('uz')
      await page.getByText('Sozlamalar', { exact: true }).waitFor({ timeout: 3000 })
      await page.locator('dialog').getByRole('button', { name: 'Yorug‘ rejim' }).click()
      await page.keyboard.press('Escape')
      if (process.env.CAPTURE)
        await page.screenshot({ path: process.env.CAPTURE + '/' + width + '-dark.png' })
      assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), 'dark')
      assert.deepEqual(errors, [])
      console.log(width + '×' + height + ' OK')
      await page.close()
    }
  } finally {
    await b.close()
  }
}
main().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
