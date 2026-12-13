import { copyFile, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { defineEventHandler } from 'h3';
import viteArrayBuffer from 'vite-plugin-arraybuffer';
import z3 from 'z3-solver/package.json';

export default defineNuxtConfig({
  compatibilityDate: '2026-12-13',

  modules: [
    '@nuxt/ui',
  ],

  app: {
    head: {
      htmlAttrs: { lang: 'zh-CN' },
      meta: [
        { name: 'referrer', content: 'no-referrer' },
      ],
      title: 'Logic Bingo',
      script: [
        { src: '/z3-built.js' },
      ],
    },
  },

  ssr: false,

  css: ['~/app.css'],

  routeRules: {
    '/**': {
      headers: {
        // to enable SharedArrayBuffer
        'Cross-Origin-Embedder-Policy': 'require-corp',
        'Cross-Origin-Opener-Policy': 'same-origin',
      },
    },
    '/': {
      redirect: { to: '/solve', statusCode: 302 },
    },
    '/z3-built.wasm': {
      // to speed up the loading of the 30MB+ WASM binary
      // also, the WASM binary exceeds the Workers static asset size limit
      redirect: {
        to: `https://registry.npmmirror.com/z3-solver/${z3.version}/files/build/z3-built.wasm`,
        statusCode: 302,
      },
    },
  },

  hooks: {
    'nitro:build:public-assets': async (nitro) => {
      const { output, routeRules } = nitro.options;
      // https://github.com/nitrojs/nitro/issues/5290
      const redirects = Object.entries(routeRules).flatMap(([route, rule]) =>
        rule.redirect
          ? [`${route} ${rule.redirect.to} ${rule.redirect.statusCode}`]
          : [],
      );

      await Promise.all([
        copyFile(
          // https://github.com/nitrojs/nitro/issues/5288
          path.resolve(import.meta.dirname, 'node_modules/z3-solver/build/z3-built.js'),
          path.resolve(output.publicDir, 'z3-built.js'),
        ),
        writeFile(path.resolve(output.publicDir, '_redirects'), `${redirects.join('\n')}\n`),
      ]);
    },
  },

  vite: {
    plugins: [
      viteArrayBuffer(),
    ],
  },

  nitro: {
    preset: 'cloudflare_module',
    static: true,
    devHandlers: [
      {
        route: '/z3-built.js',
        handler: defineEventHandler(async (ev) => {
          const id = path.resolve(import.meta.dirname, 'node_modules/z3-solver/build/z3-built.js');
          ev.respondWith(
            new Response(await readFile(id), {
              headers: {
                'Content-Type': 'application/javascript',
                'Cross-Origin-Embedder-Policy': 'require-corp',
                'Cross-Origin-Opener-Policy': 'same-origin',
              },
            }),
          );
        }),
      },
    ],
    cloudflare: {
      deployConfig: true,
      wrangler: {
        name: 'logic-bingo',
        workers_dev: true,
        preview_urls: true,
        assets: {
          // https://github.com/nitrojs/nitro/issues/5289
          not_found_handling: 'single-page-application',
        },
        route: {
          pattern: 'logic-bingo.by-ts.top',
          custom_domain: true,
        },
      },
    },
  },

  fonts: {
    provider: 'bunny',
    providers: {
      google: false,
      googleicons: false,
    },
  },

  icon: {
    clientBundle: {
      scan: true,
    },
    provider: 'none',
  },
});
