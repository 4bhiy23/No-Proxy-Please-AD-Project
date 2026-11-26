# Roll Call

An offline React Native attendance app for a classroom demo.

## Run the app

Use Node 22 LTS (22.16 or newer). In this folder, run:

```sh
npm ci
npm start
```

Open the QR code on a phone with an Expo Go version compatible with SDK 58, or press **a** or **i** for a configured Android emulator or iOS simulator. Run `npm run web` to preview the app in a browser. Use a physical phone to demonstrate taking a photo with the device camera.

## Demo

1. Tap **Sign in** to open the sample teacher account.
2. Open **Classes**, choose **Grade 8A**, and tap **Take attendance**.
3. Swipe right for present and left for absent, or tap the buttons. Review each status and save.
4. Switch to **History**, open your record, tap a status to change it, and save again.
5. Return to the roster to add a student with a gallery or camera photo, or remove a student. The day’s saved record keeps its original roster.
6. Open **Profile** to sign out. Sign back in to see the same locally saved data.

The main navigation is a bottom tab navigator. The Classes and History tabs each contain a native stack navigator. The add-student form opens as a stack modal.

The sample names and portraits are fictional. Attendance and roster data are stored locally with AsyncStorage. On a phone, imported photos are copied into the app’s documents directory. In the browser preview, gallery photos are limited to 1 MB per file and stored with the roster in browser storage.

## Checks

```sh
npm run typecheck
npm test
```
