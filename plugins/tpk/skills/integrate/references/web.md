# Web apps (React, Next.js, Vite)

Packages: `@testerpaykit/react` (button, report sheet, tester screens) on
`@testerpaykit/sdk` (without a surface, for pages that do not use React). After
installing, read `node_modules/@testerpaykit/react/README.md`.

```bash
npm install @testerpaykit/react @testerpaykit/sdk
```

## First: allow the app's address

Browsers may only talk to TesterPayKit from addresses the project knows.
Skipping this is the most common reason why nothing arrives; the browser
console then says `No 'Access-Control-Allow-Origin'`.

```bash
tpk project set-origins --id <project-id> \
  --origin http://localhost:5173 --origin https://test.example.com
```

The call replaces the whole list, so name every address, with its port.

## Start and mount

```tsx
import { TesterPayKit } from '@testerpaykit/sdk';
import { TpkTesterHub } from '@testerpaykit/react';

const tpk = TesterPayKit.start({
  projectId: import.meta.env.VITE_TPK_PROJECT_ID,
  channel: import.meta.env.VITE_TPK_CHANNEL,
  appVersion: import.meta.env.VITE_APP_VERSION,
});

export function App() {
  return (
    <>
      <YourApp />
      <TpkTesterHub tpk={tpk} />
    </>
  );
}
```

**Next.js:** put this into its own file with `'use client'` at the top, use
`NEXT_PUBLIC_…` variables and render that component in the root layout. While
the server renders, the SDK is off by itself.

`VITE_APP_VERSION` is yours to fill, Vite does not know the app's version. One
line in `vite.config.ts` takes it from `package.json`:

```ts
define: { 'import.meta.env.VITE_APP_VERSION': JSON.stringify(process.env.npm_package_version) },
```

Screens are tracked from the browser's address; hash routers work too.

## A way in for testers

The hub has to be mounted, it brings the dialog. For a button in another file,
export `tpk` from the module that starts it:

```tsx
{tpk.isOn && (
  <button onClick={() => void tpk.openVerification()}>Become a tester</button>
)}
```

Each new tab asks for a new code, because a browser has no safe place to keep a
sign-in for long.

## Test build and live site

**Without `channel: 'beta'` the SDK is off**, in development too. A page cannot
tell a test build from the real one, so the build says it. With Vite:

```bash
# .env.development (npm run dev) and .env.beta (the test site)
VITE_TPK_PROJECT_ID=<id>
VITE_TPK_CHANNEL=beta
```

| Command | Result |
|---|---|
| `npm run dev` | TesterPayKit on |
| `npm run build -- --mode beta` | test site, TesterPayKit on |
| `npm run build` | live site, TesterPayKit off |

Next.js knows no modes: set `NEXT_PUBLIC_TPK_CHANNEL=beta` in `.env.development`
and in the environment that builds the test site. The live site gets neither
variable; that is what the skill calls the store build.

If the app sends a Content-Security-Policy, add `https://api.testerpaykit.com`
(or your `apiBaseUrl`) to `connect-src`.

## Prove it

1. `npm run dev`, open the app: "Become a tester" is there and opens the dialog.
2. A report from code:
   `await tpk.submitBugReport({ title: 'Test', description: 'From the setup' })`
   returns `state`: `sent`, `waiting` or `refused` with a `reason` (the skill
   says what each one proves). `waiting` with a network error usually means the
   page's address is not allowed yet.
3. `npm run build && npm run preview`, open the app: no "Become a tester", no
   button, and the network tab shows no request to TesterPayKit.
