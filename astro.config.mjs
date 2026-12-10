import node from '@astrojs/node'
import { defineConfig } from 'astro/config'
import netlify from '@astrojs/netlify';
// export default defineConfig({
//   output: 'server',
//   adapter: node({
//     mode: 'standalone',
//   }),
// })

export default defineConfig({
  adapter: netlify()
});