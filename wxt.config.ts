import { defineConfig } from 'wxt';

export default defineConfig({
  modules: ['@wxt-dev/module-react'],
  vite: () => ({
    // The Chrome Web Store build (lib/build.ts, npm run zip:store)
    define: { __TABI_STORE__: JSON.stringify(process.env.TABI_STORE === '1') },
    css: {
      postcss: {
        plugins: [
          require('@tailwindcss/postcss'),
          require('autoprefixer'),
        ],
      },
    },
  }),
  manifest: {
    name: 'Tabi',
    short_name: 'Tabi',
    version: '1.0.0',
    description: 'Tabi works across your tabs for you: it reads pages, fills in forms and carries out tasks, with your own AI key or ChatGPT plan.',
    // The toolbar icon: one colour, never animated; the worker swaps in the dark-toolbar ink and the amber dot
    action: {
      default_title: 'Tabi',
      default_icon: {
        '16': 'icons/toolbar-light-16.png',
        '32': 'icons/toolbar-light-32.png',
        '48': 'icons/toolbar-light-48.png',
        '128': 'icons/toolbar-light-128.png',
      },
    },
    // No popup: the toolbar icon opens the side panel (entrypoints/sidepanel), as do Alt+T and the
    // right-click menu. Keys are suggestions applied at install, and lose to the browser's own
    // shortcuts; people change them on the browser's shortcuts page (Settings links there).
    permissions: ['activeTab', 'scripting', 'storage', 'debugger', 'alarms', 'notifications', 'tabGroups', 'sidePanel', 'contextMenus'],
    commands: {
      _execute_action: { suggested_key: { default: 'Alt+T' }, description: 'Open Tabi' },
      // The toolbar on selected text: ask about the selection, or the page when nothing is selected
      'ask-selection': { suggested_key: { default: 'Alt+J' }, description: 'Ask Tabi about the selected text' },
    },
    // <all_urls> covers every LLM provider, including a local Ollama
    host_permissions: ['<all_urls>'],
    // The app icon (extensions page, store, notifications): a white mark on a cobalt rounded square
    icons: {
      '16': 'icons/icon16.png',
      '32': 'icons/icon32.png',
      '48': 'icons/icon48.png',
      '128': 'icons/icon128.png',
    },
  },
});
