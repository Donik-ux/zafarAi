import { parser } from '@lezer/javascript'

// Parse source as data. Never execute generated code in the server process.
export function syntaxIssue(answer: string) {
  for (const [, label, source] of answer.matchAll(
    /^```(javascript|js|typescript|ts|jsx|tsx)[ \t]*\r?\n([\s\S]*?)^```[ \t]*\r?$/gim,
  )) {
    const lang = label.toLowerCase()
    const dialect = [lang.startsWith('t') ? 'ts' : '', lang.endsWith('x') ? 'jsx' : ''].join(' ').trim()
    const cursor = parser.configure({ dialect }).parse(source).cursor()
    do {
      if (cursor.type.isError) return label + ' line ' + source.slice(0, cursor.from).split('\n').length
    } while (cursor.next())
  }
  return ''
}
