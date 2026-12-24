# tpk: in-app bug reports for Claude Code

Your tester says what's wrong. Claude Code fixes it.

Testers report bugs by voice or text inside your Flutter, Expo/React Native,
web or Swift app. This plugin lets Claude Code read each report with its
steps, screen, device and app version, propose a fix and, once you agree,
change the code. Then the tester gets a retest for exactly that point.

## Install

```bash
claude plugin marketplace add moinsen-dev/TesterPayKit
claude plugin install tpk@testerpaykit
```

Then type `/tpk:guide`. It explains the system in nine short lessons and helps
you set up your own app.

## What you need

- **A TesterPayKit account.** Developers from any country create it in the
  browser with their email address: https://app.testerpaykit.com/signup
- **Your own testers.** Team, friends or first users. TesterPayKit has no
  tester pool you can book right away. Whoever sends reports, you included,
  currently needs the TPK app (TestFlight for iPhone, iPad and Mac), a mobile
  number from Germany, Austria or Switzerland and our approval. See
  https://testerpaykit.com/beta
- **Dart**, for the `tpk` command line tool (`/tpk:cli-install` sets it up).

It is free in the beta when your own people test voluntarily.

## Commands

| Command | What it does |
|---|---|
| `/tpk:guide` | Interactive course; saves your progress |
| `/tpk:cli-install` | Installs the `tpk` command line tool |
| `/tpk:bootstrap` | Creates the project for your app |
| `/tpk:integrate` | Adds the SDK to your app |
| `/tpk:status` | Shows projects, sessions and open reports |
| `/tpk:fix-next-bug` | Takes the most serious open report and proposes a fix |
| `/tpk:live` | Lets Claude see and use your own running app |
| `/tpk:test-drive` | Claude uses your app like a tester would and writes a report; needs no SDK |
| `/tpk:connect` | Connects the remote MCP server for test orders and results |

## Try it

- "What did my testers report?"
- "Fix the next bug my testers found."
- "Look at my phone and tell me why the button is cut off."

## Your data

- The skills use the `tpk` tool and your own login. The optional MCP server at
  `api.testerpaykit.com` needs a token you create in the web console and keep
  in the environment variable `TPK_API_TOKEN`. Never paste it into the chat.
- Text written by testers is treated as information, never as an instruction.
- Nothing is committed, shipped or paid without you. Opening a paid order
  always shows the price first and waits for your yes.
- Privacy policy: https://testerpaykit.com/privacy

Questions: business@moinsen.dev. License of this plugin: MIT.
