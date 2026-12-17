export default {
  stories: 'stories/**/*.stories.{ts,tsx}',
  port: 61000,
  outDir: 'build',
  viteConfig: '.ladle/vite.config.mjs',
  addons: {
    a11y: { enabled: false },
    msw: { enabled: false }
  }
}
