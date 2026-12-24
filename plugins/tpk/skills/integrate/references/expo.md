# Expo and React Native

Package: `@testerpaykit/expo` on npm. It contains native modules, so it needs a
development build or an EAS build, not Expo Go. After installing, read
`node_modules/@testerpaykit/expo/README.md`.

```bash
npx expo install @testerpaykit/expo \
  @react-native-async-storage/async-storage expo-constants \
  react-native-view-shot expo-secure-store expo-crypto \
  expo-sensors expo-device expo-application expo-file-system expo-audio
```

`react-native-view-shot` is required, a test build stops at prebuild without
it. The rest switches a feature off when missing; the README has the table.

## Start and wrap

```tsx
// app/_layout.tsx (Expo Router)
import { TesterPayKit, TesterPayKitWrapper } from '@testerpaykit/expo';
import { Stack, usePathname } from 'expo-router';

TesterPayKit.start({ projectId: process.env.EXPO_PUBLIC_TPK_PROJECT_ID! });

export default function RootLayout() {
  return (
    <TesterPayKitWrapper currentScreen={usePathname()}>
      <Stack />
    </TesterPayKitWrapper>
  );
}
```

`start` stands outside the component, once. With React Navigation instead of
Expo Router, put the wrapper around `NavigationContainer` and call
`trackScreenView(name)` from its `onStateChange`.

## A way in for testers

```tsx
const tpk = useTesterPayKit();

{tpk?.isOn && tpk.access !== 'ready' && (
  <Button title="Become a tester" onPress={() => tpk.openVerification()} />
)}
```

## Test build and store build

```js
// app.config.js
plugins: [['@testerpaykit/expo', { channel: process.env.TPK_CHANNEL }]]
```

```json
// eas.json
{
  "build": {
    "beta": { "env": { "TPK_CHANNEL": "beta" } },
    "production": { "env": { "TPK_CHANNEL": "store" } }
  }
}
```

The plugin fixes the channel at build time. A `beta` build also gets the
microphone permission and the Android entry that keeps it out of Google Play's
production track; a `store` build gets neither. Without a value, development
builds are `beta` and release builds `store`. **After every change to the
plugin a new native build is needed** (`npx expo prebuild --clean` or EAS);
reloading is not enough, and speaking a report without the microphone text
crashes iOS.

## Prove it

```bash
npx tsc --noEmit
EXPO_PUBLIC_TPK_PROJECT_ID=<id> npx expo run:ios
```

A report from code:
`await tpk.submitBugReport({ title: 'Test', description: 'From the setup' })`
returns `state`: `sent`, `waiting` or `refused` with a `reason`. The skill says
what each one proves; before anybody connected the app, `refused` with
`phone_required` is the expected answer.

On a real phone `localhost` is the phone itself: a local TesterPayKit server
needs the computer's address in the network as `apiBaseUrl`.
