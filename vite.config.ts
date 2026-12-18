/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

// GitHub Pages sert le site sous /<nom-du-dépôt>/.
// Sur GitHub Pages, le site est servi sous /<nom du dépôt>/ : on le lit dans GITHUB_REPOSITORY
// (fourni par GitHub Actions), pour qu'un renommage du dépôt ne casse rien.
const repoName = process.env.GITHUB_REPOSITORY?.split('/')[1] ?? 'CalendrierNounou';
const base = process.env.GITHUB_PAGES === 'true' ? `/${repoName}/` : '/';

export default defineConfig({
  base,
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Planning de garde',
        short_name: 'Planning',
        description: 'Le planning de garde partagé entre les parents et la nounou.',
        lang: 'fr',
        theme_color: '#1F4E79',
        background_color: '#F5F6F8',
        display: 'standalone',
        start_url: base,
        scope: base,
        icons: [
          { src: 'pwa-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'pwa-512-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        // Notifications push : gestionnaire écrit à la main dans public/push-handler.js.
        importScripts: ['push-handler.js'],
      },
    }),
  ],
  test: { include: ['tests/**/*.test.ts'], environment: 'node' },
});
