import { readFile, writeFile } from 'node:fs/promises'

const packages = [
  'react',
  'react-dom',
  'scheduler',
  'lucide-react',
  '@fontsource-variable/dm-sans',
]
const notices = await Promise.all(
  packages.map(async (name) => {
    const license = await readFile('node_modules/' + name + '/LICENSE', 'utf8')
    return name + '\n' + license
  }),
)
const html = await readFile('dist/index.html', 'utf8')
const text = notices.join('\n').replaceAll('&', '&amp;').replaceAll('<', '&lt;')
await writeFile(
  'dist/index.html',
  html.replace('</body>', () => '<pre hidden>' + text + '</pre></body>'),
)
