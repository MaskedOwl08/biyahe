# Run TMO Cuyo Admin Hub on a local PC

The app is plain HTML files, so the "server" only has to hand out those files.
Your data (requests, budget, staff logins) is stored in Firebase online, so **the PC needs internet**.

## 1. Get the files onto the PC
- Install Git, then: `git clone https://github.com/MaskedOwl08/biyahe.git` (use branch `main` after the pull request is merged), **or**
- On GitHub press **Code → Download ZIP** and unzip it (for example to `C:\tmo-hub`).

## 2. Start it
- **Windows:** double-click `serve.bat` (needs Python 3 from python.org with "Add to PATH" ticked, or Node.js). Keep the window open.
- **Linux/Mac:** run `./serve.sh`.

Open **http://localhost:8080/tmo-hub.html** on that PC.

## 3. Let other PCs and phones use it (same Wi-Fi/LAN)
1. On the server PC run `ipconfig` and note the **IPv4 Address** (for example `192.168.1.20`).
2. Allow the app through Windows Firewall when it asks (private network).
3. Other devices open `http://192.168.1.20:8080/tmo-hub.html`.
4. **Firebase must trust that address:** Firebase console → Authentication → Settings → **Authorized domains → Add domain** → `192.168.1.20`. Without this, sign-in fails from other devices. (`localhost` is already allowed.)
5. Give the server PC a fixed IP (router setting) so the address does not change.

## 4. One-time Firebase setup
1. Authentication → Sign-in method → turn on **Email/Password**.
2. Authentication → Users → **Add user**: `yourname@tmocuyo.app` + a password.
3. Sign in once at `login.html` (type just `yourname`).
4. Firestore → `users` → your document → change `role` from `pending` to `admin`.
5. Firestore → Rules → review `firestore.rules` from this folder, then Publish.

## 5. Keep it running
- To start automatically on Windows: press Win+R, type `shell:startup`, and put a shortcut to `serve.bat` there.
- This simple server is for office use inside your network. Do not open it to the internet.
