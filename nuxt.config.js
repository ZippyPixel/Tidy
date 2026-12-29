// https://nuxt.com/docs/api/configuration/nuxt-config
import { homedir } from 'node:os'
import { join } from 'node:path'

// WSL with the repo on a Windows drive (/mnt/d/...): DrvFs refuses to rename a directory
// whose files are in use, and that rename is how Vite swaps in re-optimized deps when it
// finds a new one mid-session (Nuxt DevTools, or astronomy-engine on the first visit to
// /sun-moon): "EACCES: permission denied, rename .../deps -> .../deps_temp_*", then 504
// "Outdated Optimize Dep" in the browser. Keep Vite's cache on the Linux disk there.
const onWindowsDrive = process.platform === 'linux' && /^\/mnt\/[a-z]\//.test(process.cwd())

export default defineNuxtConfig({
  compatibilityDate: '2025-08-18',
  devtools: { enabled: true },

  // app code stays in src/ (Nuxt 4 defaults to app/), so the '@' alias and every
  // existing '@/components/...' import keep resolving exactly as they did under Vite
  srcDir: 'src',

  css: ['~/assets/style.css'],

  modules: ['@pinia/nuxt'],

  // vue-i18n ships the esm-bundler build, which references Vue's compile-time flags
  // (__VUE_PROD_DEVTOOLS__) as bare identifiers and expects the bundler to replace them.
  // Nitro externalises node_modules by default, so on the server that file is loaded
  // as-is and the flag stays undefined. The guard reads
  //   if (process.env.NODE_ENV !== 'production' || __VUE_PROD_DEVTOOLS__)
  // which short-circuits in dev but *evaluates* the identifier once NODE_ENV=production
  // — i.e. on any real deploy — and throws ReferenceError inside `vueApp.use(i18n)`.
  // The plugin then aborts before $t is injected and every template dies with
  // "_ctx.$t is not a function". Transpiling pulls vue-i18n into the bundle so Vite
  // substitutes the flags. This is what @nuxtjs/i18n does; pinia needs no such help
  // because it guards its own flag reads with `typeof`.
  build: { transpile: ['vue-i18n'] },

  // definePageMeta is a macro: Nuxt reads a page's layout from it at build time, and the call
  // itself has nothing to do. Our pages make it at the top of a plain <script>, so it still ran
  // each time dev loaded the file, and logged NUXT_E1001 and NUXT_E1007. This drops the call.
  // It has to be listed by the path it is auto-imported from: under '#app' it isn't matched.
  // (Nor can it move into setup(): Nuxt only accepts it at the top level.)
  optimization: {
    treeShake: {
      composables: {
        server: { '#app/composables/pages': ['definePageMeta'] },
        client: { '#app/composables/pages': ['definePageMeta'] }
      }
    }
  },

  // shadcn-vue ships a barrel index.js beside each component, which collides with
  // Nuxt's file-name-derived auto-import names. Everything under ui/ is imported
  // explicitly from those barrels, so keep it out of the scan entirely.
  components: [{ path: '~/components', pathPrefix: false, ignore: ['ui/**'] }],

  vite: onWindowsDrive ? { cacheDir: join(homedir(), '.cache', 'tidy-vite') } : {},

  postcss: {
    plugins: {
      tailwindcss: {},
      autoprefixer: {}
    }
  },

  runtimeConfig: {
    // private: server-only. Filled from NUXT_WEATHER_API_KEY / NUXT_WEATHER_API_BASE at
    // runtime and never serialised into the client bundle — see server/api/*.get.js
    weatherApiKey: '',
    // the default keeps the app working with only a key configured; override per
    // environment to point at a mock or a proxy
    weatherApiBase: 'https://api.weatherapi.com/v1',
    public: {
      // the site the share card links back to (NUXT_PUBLIC_SITE_URL, e.g. https://tidy.example);
      // empty = the origin the page was opened on
      siteUrl: ''
    }
  },

  app: {
    head: {
      title: 'Tidy',
      htmlAttrs: { lang: 'en' },
      bodyAttrs: { class: 'bg-background text-foreground font-sans antialiased' },
      meta: [
        { charset: 'UTF-8' },
        { name: 'viewport', content: 'width=device-width, initial-scale=1.0' }
      ],
      link: [
        { rel: 'icon', href: '/favicon.ico' },
        // Roboto Flex + Noto Sans Bengali, self-hosted so no visitor request reaches
        // Google (their IP would otherwise go to fonts.googleapis.com before any consent).
        // Regenerate with `node scripts/fetch-fonts.mjs`; capture.js reads the same sheet.
        { rel: 'stylesheet', href: '/fonts/fonts.css' }
      ],
      script: [
        {
          // Paint the saved theme before first paint. Without this a dark-mode user
          // with no cookie yet gets a light flash, because the server has no way to
          // read prefers-color-scheme. plugins/preferences.js takes over on hydration.
          innerHTML:
            "try{var m=document.cookie.match(/(?:^|; )tidy-theme=(dark|light)/);var d=m?m[1]==='dark':window.matchMedia('(prefers-color-scheme: dark)').matches;if(d)document.documentElement.classList.add('dark')}catch(e){}",
          tagPosition: 'head'
        }
      ]
    }
  }
})
