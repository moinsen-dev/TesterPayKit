# TesterPayKit

**Your tester says what's wrong. Claude Code fixes it.** TesterPayKit is an
in-app bug reporting and feedback toolkit for Flutter, Expo/React Native, web
and Swift apps. Testers report by voice or text inside your app; Claude Code
reads the report with screen, device and app version, proposes the fix, and
the tester gets a retest. You bring the testers. Free in the beta.

🌐 **Website:** https://testerpaykit.com · 📖 **Docs:** https://testerpaykit.com/docs

> This repository is the **public hub**: the Claude Code plugin, issues and
> discussions. The product's source lives in a private repository; the
> ready-to-use packages are on pub.dev and npm (below).

## Claude Code plugin

Let your coding agent set up and use TesterPayKit:

```bash
claude plugin marketplace add moinsen-dev/TesterPayKit
claude plugin install tpk@testerpaykit
```

You get `/tpk:guide` (an interactive course through the whole system, with saved progress), `/tpk:cli-install`, `/tpk:bootstrap` (creates your project),
`/tpk:integrate` (adds the SDK to a Flutter, Expo, web or Swift app),
`/tpk:status`, `/tpk:fix-next-bug`, `/tpk:live` and `/tpk:test-drive`, plus the remote
`testerpaykit` MCP server: Claude prepares test tasks for your testers and reads
their sessions, verdicts and bug reports — and, with the live link switched
on in your own app, sees its screen, reads the notes you send from it, taps
through it and keeps a checklist of what testers should test. Connect it once with a token from the console — `/tpk:connect`
walks you through it. Details: [plugins/README.md](plugins/README.md).

## Packages

| Package | Where | Install |
|---|---|---|
| `testerpaykit` — Flutter SDK | [pub.dev](https://pub.dev/packages/testerpaykit) | `flutter pub add testerpaykit` |
| `@testerpaykit/expo` — Expo / React Native SDK | [npm](https://www.npmjs.com/package/@testerpaykit/expo) | `npx expo install @testerpaykit/expo` |
| `@testerpaykit/react` — Web / React SDK | [npm](https://www.npmjs.com/package/@testerpaykit/react) | `npm install @testerpaykit/react @testerpaykit/sdk` |
| `tpk_cli` — CLI | [pub.dev](https://pub.dev/packages/tpk_cli) | `dart pub global activate tpk_cli` |

The SDKs (Flutter, Expo, Web, Swift) ship together, with the same version
number and the same features. The Swift package is in early access
(business@moinsen.dev).

A TesterPayKit account is needed to create projects. Developers from any
country create it in the browser with their email address:
https://app.testerpaykit.com/signup

Whoever sends reports, you included, currently needs the TPK app (open beta on
TestFlight for iPhone, iPad and Mac), a mobile number from Germany, Austria or
Switzerland and our approval. How testers get in: https://testerpaykit.com/beta

## Get help / report something

- 🐞 **Bug?** → open an [Issue](../../issues/new/choose)
- 💡 **Feature idea?** → open an [Issue](../../issues/new/choose)
- 💬 **Question / discussion?** → [Discussions](../../discussions)
- 🔒 **Security issue?** → see [SECURITY.md](SECURITY.md) — please don't open a public issue

## License

The Claude Code plugin in [`plugins/tpk`](plugins/tpk) is MIT-licensed
([LICENSE](plugins/tpk/LICENSE)). The SDKs and the CLI are **commercial
software**, source-available on pub.dev and npm under the TesterPayKit
Commercial License — use as a dependency in your apps is permitted;
redistribution, forking and competing products are not. See each package's
LICENSE.

---
Made by [moinsen](https://www.moinsen.dev) in Hamburg

<!--
  Generated from the private monorepo (TesterPayKit/public/) by
  `make publish-public` — do not edit this repository directly.
-->
