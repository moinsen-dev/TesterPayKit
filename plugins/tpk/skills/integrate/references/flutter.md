# Flutter

Package: `testerpaykit` on pub.dev, for iOS and Android. Needs Flutter 3.47 or
newer. After installing, read its README; the second command prints the folder it is
in:

```bash
flutter pub add testerpaykit
grep -A1 '"name": "testerpaykit"' .dart_tool/package_config.json
```

## Start and wrap

```dart
// lib/main.dart
import 'package:testerpaykit/testerpaykit.dart';

final _navigatorKey = GlobalKey<NavigatorState>();

void main() {
  final tpk = TesterPayKit.start(
    const TesterPayKitConfig(
      projectId: String.fromEnvironment('TPK_PROJECT_ID'),
    ),
  );
  runApp(MyApp(tpk: tpk));
}

// in the MaterialApp
MaterialApp(
  navigatorKey: _navigatorKey,
  navigatorObservers: [tpk.navigatorObserver],
  builder: (context, child) => TesterPayKitWrapper(
    sdk: tpk,
    navigatorKey: _navigatorKey,
    child: child ?? const SizedBox.shrink(),
  ),
  home: const HomeScreen(),
)
```

If `main` already runs other setup, call `start` after
`WidgetsFlutterBinding.ensureInitialized()`; it needs no `await`.

**GoRouter / `MaterialApp.router`:** put the wrapper into the same `builder`,
pass the router's own `navigatorKey`, and report screens yourself, because the
observer does not see Router 2.0 changes:

```dart
router.routerDelegate.addListener(() {
  TesterPayKit.instance.trackScreenView(
    router.routerDelegate.currentConfiguration.uri.path,
  );
});
```

## A way in for testers

In the app's settings:

```dart
if (TesterPayKit.instance.isOn)
  ListTile(
    title: const Text('Become a tester'),
    onTap: () => TesterPayKit.instance.openVerification(context),
  ),
```

## Test build and store build

```bash
flutter build ipa --dart-define=TPK_CHANNEL=beta --dart-define=TPK_PROJECT_ID=<id>   # TestFlight, Play test tracks
flutter build ipa --dart-define=TPK_CHANNEL=store                                    # App Store, Play production
```

Without `TPK_CHANNEL`, debug builds are `beta` and release builds `store`.
Android: add this to the **test** flavor's manifest inside `<application>`, so
Google Play refuses that build in production:

```xml
<meta-data
    android:name="com.google.android.play.largest_release_audience"
    android:value="NONPRODUCTION" />
```

Spoken reports need `NSMicrophoneUsageDescription` (iOS) and `RECORD_AUDIO`
(Android) in the test build.

## Prove it

```bash
flutter analyze && flutter test
flutter run --dart-define=TPK_PROJECT_ID=<id>
```

A report from code:
`await TesterPayKit.instance.submitBugReport(title: 'Test', description: 'From the setup');`
It returns `sent`, `waiting` or `refused` with a reason.
The skill says what each one proves; before anybody connected the app,
`refused` with `phone_required` is the expected answer.
