# TMO Cuyo Admin Hub on the office server PC

Everything runs on one PC in the office. Staff open the hub in a browser over the office Wi-Fi/LAN.
**No internet, no Firebase.** Accounts and all records are saved in one file on the server PC (`data\tmo.db`).

## One-time setup (about 5 minutes)
1. Install **Python 3** from python.org (tick **Add python.exe to PATH**; with the new "Python install manager" run `py install 3.13`).
2. Put this folder on the PC (for example `C:\tmo-hub`). Keep it there.
3. Right-click **`setup-server.bat`** → **Run as administrator**. It will:
   - allow other office devices through Windows Firewall (port 8080),
   - make the server **start by itself** every time the PC signs in,
   - ask you to **create the first administrator** (username + password),
   - start the server.
4. Open **http://localhost:8080/** on that PC and sign in.
5. So it also comes back after a power cut: press Win+R → `netplwiz` → untick *"Users must enter a user name and password"* (Windows then signs in on its own). In the PC's BIOS, set "Restore on AC power loss" to *Power on*.

## Using it
- Other devices on the same network open `http://<server PC IPv4 address>:8080/` (run `ipconfig` on the server to see it, e.g. `192.168.1.8`).
- Give the server PC a fixed address in your router (DHCP reservation) so that address never changes.
- Add staff in the hub: **Users & Backup** (the 👥 icon on the left). Roles: Administrator, Staff (can edit), Viewer (look and print only).

## Backups (automatic)
- A backup is made **every day** into `data\backups` (last 60 days kept).
- For safety, also set `backup_dir` in `config.json` to another drive or USB (see `config.example.json`), and/or use **Users & Backup → Backup → Download a copy** now and then.
- **Restore:** close the server window, copy a backup file over `data\tmo.db`, delete `tmo.db-wal` / `tmo.db-shm` if present, start the server again.

## Updating the app later
Double-click **`update.bat`**. It downloads the latest files from GitHub (internet needed only for this step), keeps your `data` folder and `config.json`, and restarts the server by itself.

Doing it by hand instead? Replace the app files with the new ones, **but never delete the `data` folder or `config.json`**, then restart the server.

## Handy commands (Command Prompt in this folder)
```
py -3 server.py users              list accounts
py -3 server.py adduser maria staff
py -3 server.py passwd maria       reset a forgotten password
py -3 server.py backup             back up right now
```
(Use `python` instead of `py -3` if that is what your PC uses.)

## Notes
- If you double-click `serve.bat` while the automatic one is already running you will see "port 8080 already in use". That is fine: it is already running.
- To change the port or backup folder, copy `config.example.json` to `config.json` and edit it, then restart.
- Keep this on the office network only. Do not open the port to the internet.
- The older Firebase version still exists in these files (it is used only if the pages are opened from a normal web host instead of this server).

## Who can open which app

Each account has an **Apps** setting (Users & Backup, Edit): *All apps* or *Only these*. Administrators always see everything.
The server also refuses to hand saved data (PR, HR, Supply, Budget) to accounts without that app, even if someone calls it directly.

To add a new app later: add one line to `APPS` in `auth.js` (key, name, page file). It then appears in the checkbox list automatically.
People set to *All apps* get it at once; people set to *Only these* do not, until you tick it for them.
If the app saves data on the server, also add its document to `DOC_MODULES` in `server.py`.

## Voice calls (secure copy of the site)

Browsers only allow the microphone on a secure (https) page. The server can run a second, secure copy on port 8443.
One-time setup on the server PC:

    pip install cryptography
    python make-cert.py 100.80.104.1        (add the Tailscale address too, if you use it)

Open port 8443 in Windows Firewall (administrator window):

    netsh advfirewall firewall add rule name="TMO Hub Secure" dir=in action=allow protocol=TCP localport=8443

Restart the server. People who want to call (and answer) open the app at `https://<server address>:8443/` and accept the
one-time browser warning (Advanced, Continue). The normal `http://...:8080` address keeps working for everything else.

### Remove the "Not secure" warning (install the office certificate once per PC)

`make-cert.py` also writes `tmo-hub-ca.crt`. Each PC installs it once, then the padlock shows and the warning is gone:

1. On the PC, open `http://192.168.1.8:8080/tmo-hub-ca.crt` (it downloads a small file).
2. Double-click the file, choose **Install Certificate**, **Current User**, **Place all certificates in the following store**,
   **Browse** and pick **Trusted Root Certification Authorities**, then Finish and **Yes**.
   (Or in PowerShell: `Import-Certificate -FilePath "$env:USERPROFILE\Downloads\tmo-hub-ca.crt" -CertStoreLocation Cert:\CurrentUser\Root`)
3. Close and reopen the browser. Chrome and Edge use this automatically. Firefox needs: Settings, Privacy & Security, Certificates, View Certificates, Authorities, Import.
4. Phones: open the same file and install it as a CA / "profile"; on iPhone also enable it under Settings, General, About, Certificate Trust Settings.
