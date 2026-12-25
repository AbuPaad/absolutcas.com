import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://absolutcas.com',
  trailingSlash: 'ignore',
  build: {
    format: 'directory',
  },
  image: {
    service: {
      entrypoint: 'astro/assets/services/noop',
    },
  },
});
