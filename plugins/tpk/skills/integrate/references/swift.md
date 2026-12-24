# Swift (iOS 15+, macOS 12+)

A Swift package without dependencies. **Early access:** it is not in a public
repository yet. If the user has no copy, tell them to write to
business@moinsen.dev and stop here; do not invent an address. With a copy, add
it by path in Xcode or in the manifest, then read its `README.md`:

```swift
.package(path: "<path>/sdks/swift")
.product(name: "TesterPayKit", package: "swift")   // the folder's name
```

## Start and wrap

```swift
import SwiftUI
import TesterPayKit

@main
struct MyApp: App {
    init() {
        TesterPayKit.start(TesterPayKitConfig(projectId: "<project-id>"))
    }

    var body: some Scene {
        WindowGroup {
            ContentView().tpkFeedbackOverlay()
        }
    }
}
```

Name each screen with `.tpkScreen("Settings")`; in UIKit or AppKit call
`TesterPayKit.trackScreen("Settings")` in `viewDidAppear`.

Mark what must never be in a picture with `.tpkSensitive()`.

## A way in for testers

```swift
if TesterPayKit.channel == .beta {
    Button("Become a tester") { showVerification = true }
        .tpkVerificationSheet(isPresented: $showVerification)
}
```

## Test build and store build

1. Duplicate the Release configuration as "Beta" and use it to archive for
   TestFlight.
2. Build setting `TPK_CHANNEL` = `beta` for Beta, empty for Release.
3. Info.plist: `TPKChannel` = `$(TPK_CHANNEL)`.

Without a value, debug builds are `beta` and release builds `store`. Put
`NSMicrophoneUsageDescription` (spoken reports) and, on macOS, the entitlement
`com.apple.security.device.audio-input` into the Beta configuration only.

## Prove it

Build and run the app. A report from code:

```swift
let status = await TesterPayKit.shared.submitBugReport(
    BugReportInput(title: "Test", description: "From the setup"))
```

`status.state` is `.sent`, `.waiting` or `.refused` with a `reason`.
The skill says what each one proves; before anybody connected the app,
`refused` with `phone_required` is the expected answer.
