import { defineConfig, type Plugin } from 'vite';

/** Puts the script and styles inside index.html, so the built game is one file that opens with a double click. */
const oneFile = (): Plugin => ({
  name: 'one-file',
  enforce: 'post',
  generateBundle(_, bundle) {
    const page = Object.values(bundle).find((f) => f.fileName.endsWith('.html'));
    if (!page || page.type !== 'asset') return;
    let html = String(page.source);
    for (const [key, f] of Object.entries(bundle)) {
      if (f.type === 'chunk') {
        const code = f.code.replaceAll('</script', '<\\/script');
        html = html.replace(/<script[^>]*src="[^"]*"[^>]*><\/script>/, '').replace('</body>', () => `<script type="module">${code}</script>\n</body>`);
        delete bundle[key];
      } else if (f.fileName.endsWith('.css')) {
        html = html.replace(/<link rel="stylesheet"[^>]*>/, () => `<style>${String(f.source)}</style>`);
        delete bundle[key];
      }
    }
    page.source = html;
    page.fileName = 'cold-core.html';
  },
});

export default defineConfig({
  base: './',
  build: { assetsInlineLimit: 10_000_000, cssCodeSplit: false, modulePreload: false },
  plugins: [oneFile()],
});
