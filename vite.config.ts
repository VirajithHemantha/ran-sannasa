import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { defineConfig, loadEnv, type Plugin } from 'vite';

/** The code behind each address, so that index.html can ask for it at once. */
const PAGES: Record<string, string> = {
  '': '/src/Sannasa.tsx', '1': '/src/potha/Potha.tsx', '2': '/src/treasure/Treasure.tsx',
  '3': '/src/islands/Islands.tsx', '4': '/src/railway/Railway.tsx', '5': '/src/book/Book.tsx',
};

/** Tells index.html which built files each edition needs, so they load side by side instead of one after another. */
const pageFiles = (): Plugin => ({
  name: 'page-files',
  transformIndexHtml: {
    order: 'post',
    handler(html, ctx) {
      const filesOf = (page: string) => {
        const files = new Set<string>();
        const walk = (name: string) => {
          const c = ctx.bundle?.[name];
          if (!c || c.type !== 'chunk' || files.has(name) || c.isEntry) return;
          files.add(name); c.viteMetadata?.importedCss.forEach((f) => files.add(f)); c.imports.forEach(walk);
        };
        Object.values(ctx.bundle ?? {}).forEach((c) => { if (c.type === 'chunk' && c.facadeModuleId?.endsWith(page)) walk(c.fileName); });
        return [...files];
      };
      const all = Object.fromEntries(Object.entries(PAGES).map(([path, page]) => [path, filesOf(page)]));
      return html.replace('"__PAGE_FILES__"', JSON.stringify(all));
    },
  },
});

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', '');
  
  return {
    plugins: [
      react(),
      tailwindcss(),
      pageFiles(),
    ],
    define: {
      'process.env.GEMINI_API_KEY': JSON.stringify(env.GEMINI_API_KEY),
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is enabled by default. Set to false if you experience issues in cloud environments.
      hmr: process.env.DISABLE_HMR !== 'true',
    },
  };
});
