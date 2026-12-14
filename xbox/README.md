# Golden Hour Golf on Xbox

A tile for an Xbox Series console in Dev Mode. It is a tiny Windows (UWP) app
that shows the live game site full screen. The game itself is unchanged and
still served by the Go server; the tile is only a window onto it. The site
address is one constant in `MainPage.xaml.cs`.

The site sleeps after 30 idle minutes and answers 503 until woken. When the
tile finds it asleep, it opens the platform's wake page for golf, which starts
the site, waits (a minute or two), and then forwards to the game. If that
fails too, the tile shows "Can't reach the course right now." with a Try again
button.

Nothing here can be built on a Mac. GitHub Actions builds it.

## Get the package

1. Open the repo's Actions tab and pick the `xbox` workflow.
2. Press Run workflow, or open a run from a push or pull request that touched `xbox/`.
3. Download the `golf-xbox` artifact and unzip it.

The unzipped folder holds a `GolfXbox-test.cer` certificate and a
`GolfXbox_1.0.0.0_x64_Test` folder. Inside that are the app package
(`GolfXbox_1.0.0.0_x64.msix`) and `Dependencies/x64` with the five framework
packages the app needs. The certificate is made fresh on every run, so each
build is signed by a different throwaway key.

## Install on the console

1. On the Xbox, turn on Dev Mode and open Dev Home.
2. Go to Remote Access Settings and enable the Xbox Device Portal.
3. On a Mac browser on the same network, open the address below. Use the console's IP address from Remote Access Settings.

```
https://<console-ip>:11443
```

4. Accept the certificate warning.
5. Add the app package, along with the packages from `Dependencies/x64`.
6. Start "Golden Hour Golf" from the console's Dev Home or My games and apps.

## Not yet proven

The Actions build compiles the app and produces the package. Nothing has run
on a console yet, so a real console is needed to confirm each item.

- Waking a sleeping site from the tile, end to end.
- A test-signed package installs through Device Portal.
- The exact Device Portal clicks for adding a package and its dependencies.
- The WebView2 runtime is present on the console.
- WebGL is hardware accelerated there.
- The Gamepad API delivers controller input in WebView2 on the current console OS.
- The game switches to TV layout. It does so on a controller press, or when the user agent contains "Xbox", which WebView2 may not send.
