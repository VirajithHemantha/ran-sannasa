import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { defineConfig, loadEnv, type Plugin } from 'vite';

/** Tells index.html which built files the storybook at /5 needs, so they load side by side instead of one after another. */
const bookFiles = (): Plugin => ({
  name: 'book-files',
  transformIndexHtml: {
    order: 'post',
    handler(html, ctx) {
      const files = new Set<string>();
      const walk = (name: string) => {
        const c = ctx.bundle?.[name];
        if (!c || c.type !== 'chunk' || files.has(name) || c.isEntry) return;
        files.add(name); c.viteMetadata?.importedCss.forEach((f) => files.add(f)); c.imports.forEach(walk);
      };
      Object.values(ctx.bundle ?? {}).forEach((c) => { if (c.type === 'chunk' && c.facadeModuleId?.endsWith('/src/book/Book.tsx')) walk(c.fileName); });
      return html.replace('"__BOOK_FILES__"', JSON.stringify([...files]));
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
      bookFiles(),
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
