// Which build this is. The Chrome Web Store build (npm run zip:store, which
// builds with TABI_STORE=1; see wxt.config.ts) leaves out run_code, the
// model's own page-reading code: the store doesn't allow an extension to run
// code that isn't in its package. Everything else is the same as the build
// from GitHub. The value is fixed at build time, so the store build doesn't
// even contain what it leaves out.

declare const __TABI_STORE__: boolean | undefined;

export const STORE_BUILD = typeof __TABI_STORE__ !== 'undefined' && __TABI_STORE__ === true;
