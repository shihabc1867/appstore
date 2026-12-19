# My App Store

A personal app store that runs in the browser and installs on a phone like a normal app (PWA). It lists your own web apps and Android APKs so people can open or download them from one place.

**Live:** https://shihabc1867.github.io/appstore/

## Features

**For users**

- Sign in with Google
- Browse all published apps, with search, categories and sorting
- App details page with screenshots, ratings and reviews
- Open web apps or download APK files, with short install instructions
- Favorites
- Report a problem or ask a question about an app
- "New" and "Updated" badges (for 14 days)
- Announcements and push notifications
- Light and dark theme
- English and Bangla (BN button in the header)
- Works offline: the last loaded app list is saved on the device
- Installable on the phone home screen

**For the admin**

- Add, edit, publish or hide apps
- Dashboard
- View and manage reports and user questions
- Users and logins list, with the option to block users
- Send push notifications
- Post announcements
- Private vault for links, notes, images, audio, video and files
- Download a backup and restore from it

## Tech

- Plain HTML, CSS and JavaScript (ES modules), no build step
- Firebase: Google sign-in and Firestore database
- Service worker for offline use and push notifications
- Hosted on GitHub Pages

## Project structure

| File | Purpose |
|------|---------|
| `index.html` | Page shell: loading, login and main layout |
| `app.js` | Starts the app, routing, login flow, PWA install button |
| `auth.js` | Google sign-in and admin check |
| `firebase.js`, `config.js` | Firebase setup and app settings |
| `store.js` | App list, app details, search, sort, offline cache |
| `admin.js` | Admin home and add/edit app form |
| `vault.js` | Admin private vault |
| `users.js` | User tracking, blocking, users screen |
| `reviews.js` | Ratings and reviews |
| `reports.js`, `questions.js` | Problem reports and user questions |
| `favs.js` | Favorites |
| `shots.js` | App screenshots |
| `announce.js` | Announcements |
| `push.js`, `notify.js` | Push and in-app notifications |
| `dashboard.js` | Admin dashboard |
| `restore.js` | Restore from backup |
| `i18n.js` | English and Bangla text |
| `theme.js` | Light and dark theme |
| `util.js` | Small helper functions |
| `sw.js` | Service worker (offline and push) |
| `manifest.json` | PWA settings (name, colors, icons) |
| `style.css` | Styles |
| `app-icon-192.png`, `app-icon-512.png` | App icons |

## Setup

1. Create a Firebase project at https://console.firebase.google.com.
2. Turn on **Google** sign-in (Authentication) and create a **Firestore** database.
3. Add your Firebase project settings in `config.js` and `firebase.js`.
4. Add your Firestore security rules, so only the admin can write apps and read private data.
5. Upload all files to a GitHub repository.
6. In the repository go to **Settings → Pages**, choose the `main` branch and the root folder, then save.
7. Open the Pages link in Chrome on your phone and tap **Install app**.

## Updating the app

- After changing any file, increase the `CACHE` version at the top of `sw.js` (for example `store-v22` to `store-v23`). This makes phones load the new files.
- If you change an icon, save it under a **new file name** and update `manifest.json`, `index.html`, `app.js` and `sw.js`. Icons are cached by name, so the old picture can stay if the name is reused.
- After an icon change, uninstall the app from the phone and install it again.

## Notes

- Do not put passwords or secret keys in a public repository. Firebase web settings are meant to be public, but protect your data with Firestore security rules.
- APK files are not stored in this repository. Each app entry holds its download link.
