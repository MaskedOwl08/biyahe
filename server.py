#!/usr/bin/env python3
"""TMO Cuyo Admin Hub - local office server.

Serves the hub pages, handles staff sign-in, and stores all office data in one
SQLite file (data/tmo.db) on this PC. No internet and no extra packages needed:
only Python 3.8+ (standard library).

  python server.py                 start the server
  python server.py adduser NAME [admin|staff|viewer]
  python server.py passwd NAME     reset someone's password
  python server.py users           list accounts
  python server.py backup          make a backup now
"""
import datetime
import functools
import getpass
import hashlib
import hmac
import json
import os
import re
import secrets
import shutil
import socket
import sqlite3
import sys
import threading
import time
from http.cookies import SimpleCookie
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, unquote, urlparse

ROOT = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(ROOT, 'data')
DB = os.path.join(DATA, 'tmo.db')
BK = os.path.join(DATA, 'backups')
CFG_FILE = os.path.join(ROOT, 'config.json')

DEFAULTS = {
    'port': 8080,
    'backup_dir': '',          # optional second folder for backups, e.g. "D:\\TMO-Backups" (USB / other drive)
    'backup_keep_days': 60,
    'session_hours': 12,
    'https_port': 8443,        # secure copy of the site, needed for voice calls. Only starts when data\\cert.pem and key.pem exist (see make-cert.py)
}
ROLES = ('admin', 'staff', 'viewer', 'disabled')
MAX_BODY = 6 * 1024 * 1024
COOKIE = 'tmo_session'
PBKDF2_ITERS = 200_000


def load_cfg():
    cfg = dict(DEFAULTS)
    try:
        with open(CFG_FILE, encoding='utf-8') as f:
            cfg.update(json.load(f))
    except FileNotFoundError:
        pass
    except Exception as e:
        print('config.json problem (using defaults):', e)
    return cfg


CFG = load_cfg()


# ---------------------------------------------------------------- database
SIGNALS = {}    # username -> waiting voice-call messages (offer / answer / hangup ...), kept in memory only
SIG_LOCK = threading.Lock()
CERT = os.path.join(DATA, 'cert.pem')
KEY = os.path.join(DATA, 'key.pem')
PRESENCE = {}   # username -> last time the chat asked (for the green 'active' dot)
TYPING = {}     # (room, username) -> last time they typed


def q_first(path, key):
    from urllib.parse import urlparse, parse_qs
    v = parse_qs(urlparse(path).query).get(key)
    return v[0] if v else None


def conn():
    c = sqlite3.connect(DB, timeout=15)
    c.row_factory = sqlite3.Row
    c.execute('PRAGMA journal_mode=WAL')
    c.execute('PRAGMA busy_timeout=15000')
    return c


# Apps a person can be given. NULL/missing list = all apps. Admins always have everything.
# (the list of apps lives in auth.js APPS; the server only checks the key looks sane, so new apps need no server change)
KEY_RE = re.compile(r'^[a-z0-9_]{1,24}$')
MODULE_KEYS = ['pr', 'hr', 'sp', 'budget', 'mpos', 'receipt', 'recon', 'dts', 'supinv']
# saved-data documents and the app(s) that may read / write them (anything not listed follows the role only)
DOC_MODULES = {
    'office/requests': (['pr'], ['pr']),
    'office/hr': (['hr'], ['hr']),
    'office/sp': (['sp'], ['sp']),
    'office/budget': (['budget', 'pr'], ['budget']),
}


def mods_from_db(raw):
    if raw in (None, '', '*'):
        return None
    try:
        v = json.loads(raw)
        return [k for k in v if isinstance(k, str) and KEY_RE.match(k)] if isinstance(v, list) else None
    except Exception:
        return None


def clean_mods(v):
    """Admin input -> JSON text to store (None = all apps)."""
    if v in (None, '*', 'all'):
        return None
    if not isinstance(v, list):
        raise ApiError(400, 'Choose the apps this person can use.')
    return json.dumps(sorted({k for k in v if isinstance(k, str) and KEY_RE.match(k)}))


def init_db():
    os.makedirs(DATA, exist_ok=True)
    c = conn()
    c.executescript('''
    CREATE TABLE IF NOT EXISTS users(username TEXT PRIMARY KEY, name TEXT NOT NULL, role TEXT NOT NULL,
        pw TEXT NOT NULL, created INTEGER, last_login INTEGER);
    CREATE TABLE IF NOT EXISTS docs(path TEXT PRIMARY KEY, data TEXT NOT NULL, rev INTEGER NOT NULL,
        updated INTEGER, updated_by TEXT);
    CREATE TABLE IF NOT EXISTS sessions(th TEXT PRIMARY KEY, username TEXT NOT NULL, expires INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS log(id INTEGER PRIMARY KEY AUTOINCREMENT, ts INTEGER, username TEXT, action TEXT, detail TEXT);
    CREATE TABLE IF NOT EXISTS chat(id INTEGER PRIMARY KEY AUTOINCREMENT, ts INTEGER, sender TEXT NOT NULL, room TEXT NOT NULL, body TEXT NOT NULL);
    CREATE INDEX IF NOT EXISTS chat_room ON chat(room, id);
    CREATE TABLE IF NOT EXISTS chat_groups(id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, created_by TEXT, created INTEGER);
    CREATE TABLE IF NOT EXISTS chat_members(gid INTEGER NOT NULL, username TEXT NOT NULL, PRIMARY KEY(gid, username));
    CREATE TABLE IF NOT EXISTS chat_read(username TEXT NOT NULL, room TEXT NOT NULL, last_id INTEGER NOT NULL, PRIMARY KEY(username, room));
    ''')
    try:
        c.execute('ALTER TABLE chat ADD COLUMN deleted INTEGER NOT NULL DEFAULT 0')
    except sqlite3.OperationalError:
        pass
    try:
        c.execute('ALTER TABLE users ADD COLUMN modules TEXT')
    except sqlite3.OperationalError:
        pass   # column already there
    c.commit()
    c.close()


def now():
    return int(time.time())


def hash_pw(pw, salt=None):
    salt = salt or secrets.token_bytes(16)
    h = hashlib.pbkdf2_hmac('sha256', pw.encode('utf-8'), salt, PBKDF2_ITERS)
    return 'pbkdf2$%d$%s$%s' % (PBKDF2_ITERS, salt.hex(), h.hex())


def check_pw(pw, stored):
    try:
        _, it, salt, h = stored.split('$')
        calc = hashlib.pbkdf2_hmac('sha256', pw.encode('utf-8'), bytes.fromhex(salt), int(it))
        return hmac.compare_digest(calc.hex(), h)
    except Exception:
        return False


DUMMY = hash_pw('x')
USER_RE = re.compile(r'^[a-z0-9._-]{2,32}$')


def norm_user(u):
    u = str(u or '').strip().lower()
    if '@' in u:
        u = u.split('@')[0]
    return u


def audit(c, user, action, detail=''):
    c.execute('INSERT INTO log(ts,username,action,detail) VALUES(?,?,?,?)', (now(), user, action, detail))
    c.execute('DELETE FROM log WHERE id <= (SELECT MAX(id) FROM log) - 5000')


# ----------------------------------------------------------------- backups
def make_backup(manual=False):
    os.makedirs(BK, exist_ok=True)
    stamp = datetime.datetime.now()
    name = 'tmo-%s%s.db' % (stamp.strftime('%Y-%m-%d_%H%M%S') if manual else stamp.strftime('%Y-%m-%d'),
                            '-manual' if manual else '')
    dst = os.path.join(BK, name)
    src = sqlite3.connect(DB)
    out = sqlite3.connect(dst)
    try:
        src.backup(out)
    finally:
        out.close()
        src.close()
    extra = (CFG.get('backup_dir') or '').strip()
    if extra:
        try:
            os.makedirs(extra, exist_ok=True)
            shutil.copy2(dst, os.path.join(extra, name))
        except Exception as e:
            print('!! Could not copy backup to', extra, '-', e)
    prune_backups([BK] + ([extra] if extra else []))
    return name


def prune_backups(dirs):
    keep = max(7, int(CFG.get('backup_keep_days') or 60))
    cutoff = time.time() - keep * 86400
    for d in dirs:
        try:
            files = sorted((f for f in os.listdir(d) if re.match(r'^tmo-.*\.db$', f)),
                           key=lambda f: os.path.getmtime(os.path.join(d, f)), reverse=True)
            for f in files[7:]:
                p = os.path.join(d, f)
                if os.path.getmtime(p) < cutoff:
                    os.remove(p)
        except Exception:
            pass


def list_backups():
    try:
        fs = [f for f in os.listdir(BK) if re.match(r'^tmo-.*\.db$', f)]
    except FileNotFoundError:
        return []
    fs.sort(key=lambda f: os.path.getmtime(os.path.join(BK, f)), reverse=True)
    return [{'name': f, 'size': os.path.getsize(os.path.join(BK, f)),
             'time': int(os.path.getmtime(os.path.join(BK, f)))} for f in fs[:60]]


def backup_loop():
    while True:
        try:
            daily = os.path.join(BK, 'tmo-%s.db' % datetime.date.today().isoformat())
            if not os.path.exists(daily):
                make_backup()
                print('Daily backup saved:', os.path.basename(daily))
        except Exception as e:
            print('!! Backup failed:', e)
        time.sleep(600)


# ------------------------------------------------------------ rate limiting
_fails = {}
_fl = threading.Lock()


def too_many(ip):
    with _fl:
        n, t = _fails.get(ip, (0, 0))
        if t and time.time() - t > 600:
            _fails.pop(ip, None)
            return False
        return n >= 8


def note_fail(ip):
    with _fl:
        n, t = _fails.get(ip, (0, time.time()))
        _fails[ip] = (n + 1, t or time.time())


def clear_fail(ip):
    with _fl:
        _fails.pop(ip, None)


# ------------------------------------------------------------------ server
class ApiError(Exception):
    def __init__(self, status, msg, code=None):
        self.status, self.msg, self.code = status, msg, code


STATIC_EXT = {'.html', '.js', '.mjs', '.css', '.png', '.jpg', '.jpeg', '.svg', '.ico', '.webmanifest', '.woff2', '.txt', '.crt'}
DOC_RE = re.compile(r'^[a-z0-9_-]{1,40}$')


def role_can(role, coll, ident, user, write):
    need = DOC_MODULES.get(coll + '/' + ident)
    if need and role != 'admin' and user.get('modules') is not None:
        if not any(m in user['modules'] for m in need[1 if write else 0]):
            return False
    if coll == 'users':
        return (not write) and (ident == user['username'] or role == 'admin')
    if coll in ('office', 'board'):
        if role in ('admin', 'staff'):
            return True
        return role == 'viewer' and not write
    return False


class H(SimpleHTTPRequestHandler):
    server_version = 'TMOHub'
    # Windows can map .js/.mjs to the wrong type, which breaks ES modules; set them explicitly.
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map, '.crt': 'application/x-x509-ca-cert', '.js': 'text/javascript', '.mjs': 'text/javascript',
                      '.css': 'text/css', '.svg': 'image/svg+xml', '.html': 'text/html; charset=utf-8', '.json': 'application/json'}

    # --- plumbing
    def log_message(self, fmt, *a):
        try:
            if str(a[1]).startswith(('4', '5')):
                sys.stderr.write('%s %s\n' % (self.address_string(), fmt % a))
        except Exception:
            pass

    def send_response(self, code, message=None):
        self._sent = set()
        super().send_response(code, message)

    def send_header(self, k, v):
        self._sent.add(k.lower())
        super().send_header(k, v)

    def end_headers(self):
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.send_header('Referrer-Policy', 'same-origin')
        if 'cache-control' not in self._sent:
            self.send_header('Cache-Control', 'no-cache')
        super().end_headers()

    def reply(self, obj, status=200, headers=None):
        raw = json.dumps(obj).encode('utf-8')
        self.send_response(status)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Content-Length', str(len(raw)))
        self.send_header('Cache-Control', 'no-store')
        for k, v in (headers or {}).items():
            self.send_header(k, v)
        self.end_headers()
        if self.command != 'HEAD':
            self.wfile.write(raw)

    def body(self):
        n = int(self.headers.get('Content-Length') or 0)
        if n > MAX_BODY:
            raise ApiError(413, 'That is too large to save.')
        raw = self.rfile.read(n) if n else b''
        try:
            return json.loads(raw.decode('utf-8')) if raw else {}
        except ValueError:
            raise ApiError(400, 'Bad request.')

    def current_user(self):
        ck = SimpleCookie(self.headers.get('Cookie') or '')
        if COOKIE not in ck:
            return None
        th = hashlib.sha256(ck[COOKIE].value.encode()).hexdigest()
        c = conn()
        try:
            r = c.execute('SELECT s.expires, u.username, u.name, u.role, u.modules FROM sessions s JOIN users u ON u.username=s.username WHERE s.th=?',
                          (th,)).fetchone()
            if not r or r['expires'] < now() or r['role'] == 'disabled':
                return None
            # sliding expiry
            c.execute('UPDATE sessions SET expires=? WHERE th=?', (now() + int(CFG['session_hours']) * 3600, th))
            c.commit()
            return {'username': r['username'], 'name': r['name'], 'role': r['role'], 'modules': mods_from_db(r['modules']), 'th': th}
        finally:
            c.close()

    def need(self, *roles):
        u = self.current_user()
        if not u:
            raise ApiError(401, 'Please sign in.', 'auth/requires-login')
        if roles and u['role'] not in roles:
            raise ApiError(403, 'You do not have permission to do that.')
        return u

    # --- dispatch
    def do_GET(self):
        self.route('GET')

    def do_HEAD(self):
        self.route('HEAD')

    def do_POST(self):
        self.route('POST')

    def do_PUT(self):
        self.route('PUT')

    def do_PATCH(self):
        self.route('PATCH')

    def do_DELETE(self):
        self.route('DELETE')

    def route(self, method):
        try:
            p = urlparse(self.path)
            path = unquote(p.path)
            if path.startswith('/api/'):
                return self.api(method, [s for s in path[5:].split('/') if s], parse_qs(p.query))
            if method not in ('GET', 'HEAD'):
                raise ApiError(405, 'Not allowed.')
            if path in ('/', ''):
                self.send_response(302)
                self.send_header('Location', '/tmo-hub.html')
                self.end_headers()
                return
            parts = [s for s in path.split('/') if s]
            name = parts[-1] if parts else ''
            ext = os.path.splitext(name)[1].lower()
            ok = parts and not any(s.startswith('.') for s in parts) and (name == 'manifest.json' or ext in STATIC_EXT)
            if not ok or parts[0] in ('data',):
                raise ApiError(404, 'Not found.')
            return SimpleHTTPRequestHandler.do_GET(self) if method == 'GET' else SimpleHTTPRequestHandler.do_HEAD(self)
        except ApiError as e:
            self._sent = getattr(self, '_sent', set())
            self.reply({'error': e.msg, 'code': e.code}, e.status)
        except (ConnectionResetError, BrokenPipeError):
            pass
        except Exception as e:  # never leak details to the browser
            sys.stderr.write('!! %s %s: %r\n' % (method, self.path, e))
            try:
                self.reply({'error': 'Server error. Please try again.'}, 500)
            except Exception:
                pass

    # --- api
    def api(self, method, seg, q):
        if method not in ('GET', 'HEAD') and self.headers.get('X-TMO') != '1':
            raise ApiError(403, 'Bad request.')
        if seg == ['ping']:
            return self.reply({'ok': True, 'local': True})
        if seg == ['login'] and method == 'POST':
            return self.login()
        if seg == ['logout'] and method == 'POST':
            u = self.current_user()
            if u:
                c = conn()
                c.execute('DELETE FROM sessions WHERE th=?', (u['th'],))
                c.commit()
                c.close()
            return self.reply({'ok': True}, headers={'Set-Cookie': '%s=; Path=/; Max-Age=0; HttpOnly; SameSite=Strict' % COOKIE})
        if seg == ['me'] and method == 'GET':
            u = self.need()
            return self.reply({'username': u['username'], 'name': u['name'], 'role': u['role'], 'modules': u['modules']})
        if seg == ['me', 'password'] and method == 'POST':
            return self.change_own_password()
        if seg and seg[0] == 'doc' and len(seg) == 3:
            return self.doc(method, seg[1], seg[2])
        if seg and seg[0] == 'users':
            return self.users(method, seg)
        if seg and seg[0] == 'chat':
            return self.chat(method, seg)
        if seg and seg[0] == 'call':
            return self.call(method, seg)
        if seg == ['log'] and method == 'GET':
            self.need('admin')
            c = conn()
            rows = [dict(r) for r in c.execute('SELECT ts,username,action,detail FROM log ORDER BY id DESC LIMIT 200')]
            c.close()
            return self.reply({'log': rows})
        if seg == ['backups']:
            self.need('admin')
            if method == 'POST':
                name = make_backup(manual=True)
                u = self.current_user()
                c = conn()
                audit(c, u['username'], 'backup', name)
                c.commit()
                c.close()
                return self.reply({'ok': True, 'name': name, 'backups': list_backups()})
            return self.reply({'backups': list_backups(), 'extra': CFG.get('backup_dir') or ''})
        if seg == ['backup'] and method == 'GET':
            self.need('admin')
            return self.download_backup()
        raise ApiError(404, 'Not found.')

    def login(self):
        d = self.body()
        ip = self.client_address[0]
        if too_many(ip):
            raise ApiError(429, 'Too many attempts. Wait a few minutes and try again.', 'auth/too-many-requests')
        u = norm_user(d.get('username'))
        pw = str(d.get('password') or '')
        c = conn()
        try:
            r = c.execute('SELECT * FROM users WHERE username=?', (u,)).fetchone()
            good = check_pw(pw, r['pw'] if r else DUMMY) and r is not None and r['role'] != 'disabled'
            if not good:
                note_fail(ip)
                audit(c, u[:32], 'login failed', ip)
                c.commit()
                raise ApiError(401, 'Wrong username or password.', 'auth/invalid-credential')
            clear_fail(ip)
            token = secrets.token_urlsafe(32)
            th = hashlib.sha256(token.encode()).hexdigest()
            c.execute('DELETE FROM sessions WHERE expires < ?', (now(),))
            c.execute('INSERT INTO sessions(th,username,expires) VALUES(?,?,?)', (th, u, now() + int(CFG['session_hours']) * 3600))
            c.execute('UPDATE users SET last_login=? WHERE username=?', (now(), u))
            audit(c, u, 'login', ip)
            c.commit()
        finally:
            c.close()
        ck = '%s=%s; Path=/; Max-Age=%d; HttpOnly; SameSite=Strict' % (COOKIE, token, int(CFG['session_hours']) * 3600)
        return self.reply({'username': u, 'name': r['name'], 'role': r['role']}, headers={'Set-Cookie': ck})

    def change_own_password(self):
        u = self.need()
        d = self.body()
        old, new = str(d.get('old') or ''), str(d.get('new') or '')
        if len(new) < 8:
            raise ApiError(400, 'New password must be at least 8 characters.')
        c = conn()
        try:
            r = c.execute('SELECT pw FROM users WHERE username=?', (u['username'],)).fetchone()
            if not check_pw(old, r['pw']):
                raise ApiError(400, 'Current password is wrong.')
            c.execute('UPDATE users SET pw=? WHERE username=?', (hash_pw(new), u['username']))
            c.execute('DELETE FROM sessions WHERE username=? AND th<>?', (u['username'], u['th']))
            audit(c, u['username'], 'password changed', '')
            c.commit()
        finally:
            c.close()
        return self.reply({'ok': True})

    def doc(self, method, coll, ident):
        if not (DOC_RE.match(coll) and DOC_RE.match(ident)):
            raise ApiError(400, 'Bad request.')
        u = self.need()
        path = coll + '/' + ident
        write = method in ('PUT', 'POST')
        if not role_can(u['role'], coll, ident, u, write):
            raise ApiError(403, 'You do not have permission to do that.')
        c = conn()
        try:
            if method in ('GET', 'HEAD'):
                if coll == 'users':
                    r = c.execute('SELECT username,name,role,modules FROM users WHERE username=?', (ident,)).fetchone()
                    dd = dict(r) if r else None
                    if dd:
                        dd['modules'] = mods_from_db(dd['modules'])
                    return self.reply({'exists': bool(r), 'data': dd, 'rev': 0})
                r = c.execute('SELECT data,rev FROM docs WHERE path=?', (path,)).fetchone()
                return self.reply({'exists': bool(r), 'data': json.loads(r['data']) if r else None, 'rev': r['rev'] if r else 0})
            if method == 'PUT':
                d = self.body()
                data = d.get('data')
                if not isinstance(data, dict):
                    raise ApiError(400, 'Bad request.')
                c.execute('BEGIN IMMEDIATE')
                r = c.execute('SELECT data,rev FROM docs WHERE path=?', (path,)).fetchone()
                if r and d.get('merge'):
                    cur = json.loads(r['data'])
                    cur.update(data)
                    data = cur
                raw = json.dumps(data, separators=(',', ':'))
                if len(raw) > MAX_BODY:
                    raise ApiError(413, 'That is too large to save.')
                rev = (r['rev'] if r else 0) + 1
                c.execute('INSERT OR REPLACE INTO docs(path,data,rev,updated,updated_by) VALUES(?,?,?,?,?)',
                          (path, raw, rev, now(), u['username']))
                audit(c, u['username'], 'save', path)
                c.commit()
                return self.reply({'ok': True, 'rev': rev})
        finally:
            c.close()
        raise ApiError(405, 'Not allowed.')

    # --- office chat: one shared "Office" room plus one-to-one rooms. Polled by chat.js; nothing leaves this PC.
    def chat(self, method, seg):
        u = self.need()
        me = u['username']
        PRESENCE[me] = time.time()
        c = conn()
        try:
            def ok_room(room):
                if room == 'all':
                    return True
                if room.startswith('g:') and room[2:].isdigit():
                    return bool(c.execute('SELECT 1 FROM chat_members WHERE gid=? AND username=?', (int(room[2:]), me)).fetchone())
                if room.startswith('dm:'):
                    parts = room[3:].split('|')
                    if len(parts) == 2 and me in parts and parts[0] < parts[1]:
                        other = parts[1] if parts[0] == me else parts[0]
                        r = c.execute("SELECT 1 FROM users WHERE username=? AND role!='disabled'", (other,)).fetchone()
                        return bool(r) and other != me
                return False

            def my_groups():
                out = []
                for g in c.execute('SELECT g.id,g.name,g.created_by FROM chat_groups g JOIN chat_members m ON m.gid=g.id WHERE m.username=? ORDER BY g.id', (me,)):
                    mem = [dict(x) for x in c.execute('SELECT u.username,u.name FROM chat_members m JOIN users u ON u.username=m.username WHERE m.gid=? ORDER BY u.name', (g['id'],))]
                    out.append({'room': 'g:%d' % g['id'], 'id': g['id'], 'name': g['name'], 'created_by': g['created_by'], 'members': mem})
                return out

            def mark(room, last_id):
                c.execute('INSERT INTO chat_read(username,room,last_id) VALUES(?,?,?) ON CONFLICT(username,room) DO UPDATE SET last_id=MAX(last_id,excluded.last_id)',
                          (me, room, last_id))
                c.commit()
            if seg == ['chat', 'rooms'] and method == 'GET':
                tnow = time.time()
                people = [dict(r) for r in c.execute("SELECT username,name FROM users WHERE role!='disabled' AND username!=? ORDER BY name", (me,))]
                groups = my_groups()
                mine_rooms = {g['room'] for g in groups}
                unread = {}
                for r in c.execute("""SELECT m.room, COUNT(*) n FROM chat m LEFT JOIN chat_read r ON r.username=? AND r.room=m.room
                        WHERE m.sender!=? AND m.deleted=0 AND m.id>COALESCE(r.last_id,0) GROUP BY m.room""", (me, me)):
                    room = r['room']
                    if room == 'all' or (room.startswith('dm:') and me in room[3:].split('|')) or room in mine_rooms:
                        unread[room] = r['n']
                last = {}
                for r in c.execute('SELECT m.room,m.ts,m.sender,m.body,m.deleted FROM chat m WHERE m.id IN (SELECT MAX(id) FROM chat GROUP BY room)'):
                    if r['room'] == 'all' or (r['room'].startswith('dm:') and me in r['room'][3:].split('|')) or r['room'] in mine_rooms:
                        last[r['room']] = {'ts': r['ts'], 'mine': r['sender'] == me, 'sender': r['sender'],
                                           'body': 'Message unsent' if r['deleted'] else r['body'][:80]}
                for p in people:
                    a, b = sorted([me, p['username']])
                    p['room'] = 'dm:%s|%s' % (a, b)
                    p['online'] = tnow - PRESENCE.get(p['username'], 0) < 45
                return self.reply({'me': me, 'people': people, 'groups': groups, 'unread': unread, 'last': last,
                                   'https_port': int(CFG.get('https_port') or 0) if os.path.exists(CERT) and os.path.exists(KEY) else 0})
            if seg == ['chat', 'groups'] and method == 'POST':
                d = self.body()
                name = str(d.get('name') or '').strip()[:60]
                want = {str(x) for x in (d.get('members') or [])}
                want.discard(me)
                ok = {r['username'] for r in c.execute("SELECT username FROM users WHERE role!='disabled'")}
                want &= ok
                if not name:
                    raise ApiError(400, 'Give the group a name.')
                if not want:
                    raise ApiError(400, 'Choose at least one person.')
                cur = c.execute('INSERT INTO chat_groups(name,created_by,created) VALUES(?,?,?)', (name, me, now()))
                gid = cur.lastrowid
                for m in want | {me}:
                    c.execute('INSERT OR IGNORE INTO chat_members(gid,username) VALUES(?,?)', (gid, m))
                sys_cur = c.execute('INSERT INTO chat(ts,sender,room,body) VALUES(?,?,?,?)', (now(), me, 'g:%d' % gid, '👋 created the group "%s"' % name))
                c.commit()
                return self.reply({'room': 'g:%d' % gid})
            if len(seg) == 4 and seg[1] == 'groups' and seg[2].isdigit() and method == 'POST' and seg[3] in ('add', 'leave'):
                gid = int(seg[2])
                if not ok_room('g:%d' % gid):
                    raise ApiError(403, 'That group is not available.')
                if seg[3] == 'leave':
                    c.execute('DELETE FROM chat_members WHERE gid=? AND username=?', (gid, me))
                    c.execute('INSERT INTO chat(ts,sender,room,body) VALUES(?,?,?,?)', (now(), me, 'g:%d' % gid, '🚪 left the group'))
                    if not c.execute('SELECT 1 FROM chat_members WHERE gid=?', (gid,)).fetchone():
                        c.execute('DELETE FROM chat_groups WHERE id=?', (gid,))
                        c.execute('DELETE FROM chat WHERE room=?', ('g:%d' % gid,))
                    c.commit()
                    return self.reply({'ok': True})
                d = self.body()
                ok = {r['username']: r['name'] for r in c.execute("SELECT username,name FROM users WHERE role!='disabled'")}
                added = []
                for m in {str(x) for x in (d.get('members') or [])}:
                    if m in ok and not c.execute('SELECT 1 FROM chat_members WHERE gid=? AND username=?', (gid, m)).fetchone():
                        c.execute('INSERT INTO chat_members(gid,username) VALUES(?,?)', (gid, m))
                        added.append(ok[m])
                if added:
                    c.execute('INSERT INTO chat(ts,sender,room,body) VALUES(?,?,?,?)', (now(), me, 'g:%d' % gid, '➕ added ' + ', '.join(added)))
                c.commit()
                return self.reply({'ok': True, 'added': added})
            if len(seg) == 3 and seg[2] == 'typing' and method == 'POST':
                if not ok_room(seg[1]):
                    raise ApiError(403, 'That conversation is not available.')
                TYPING[(seg[1], me)] = time.time()
                return self.reply({'ok': True})
            if len(seg) == 3 and seg[1] == 'msg' and method == 'DELETE':
                r = c.execute('SELECT sender FROM chat WHERE id=?', (int(seg[2]) if seg[2].isdigit() else 0,)).fetchone()
                if not r or r['sender'] != me:
                    raise ApiError(403, 'You can only unsend your own messages.')
                c.execute("UPDATE chat SET deleted=1, body='' WHERE id=?", (int(seg[2]),))
                c.commit()
                return self.reply({'ok': True})
            if len(seg) == 2 and method == 'GET':
                room = seg[1]
                if not ok_room(room):
                    raise ApiError(403, 'That conversation is not available.')
                rows = [dict(r) for r in c.execute(
                    'SELECT m.id,m.ts,m.sender,m.body,m.deleted,u.name FROM chat m LEFT JOIN users u ON u.username=m.sender WHERE m.room=? ORDER BY m.id DESC LIMIT 200',
                    (room,))][::-1]
                if rows:
                    mark(room, rows[-1]['id'])
                tnow = time.time()
                typing = []
                for (rm, who), t in list(TYPING.items()):
                    if rm == room and who != me and tnow - t < 5:
                        n = c.execute('SELECT name FROM users WHERE username=?', (who,)).fetchone()
                        typing.append(n['name'] if n else who)
                out = {'messages': rows, 'typing': typing}
                if room.startswith('dm:'):
                    other = [p for p in room[3:].split('|') if p != me][0]
                    sr = c.execute('SELECT last_id FROM chat_read WHERE username=? AND room=?', (other, room)).fetchone()
                    out['seen_id'] = sr['last_id'] if sr else 0
                    out['online'] = tnow - PRESENCE.get(other, 0) < 45
                return self.reply(out)
            if len(seg) == 2 and method == 'POST':
                room = seg[1]
                if not ok_room(room):
                    raise ApiError(403, 'That conversation is not available.')
                text = str(self.body().get('body') or '').strip()[:2000]
                if not text:
                    raise ApiError(400, 'Type a message first.')
                cur = c.execute('INSERT INTO chat(ts,sender,room,body) VALUES(?,?,?,?)', (now(), me, room, text))
                mark(room, cur.lastrowid)
                TYPING.pop((room, me), None)
                return self.reply({'id': cur.lastrowid})
            raise ApiError(404, 'Not found.')
        finally:
            c.close()

    # --- voice calls: the browsers talk to each other directly; this only passes their hello messages along.
    def call(self, method, seg):
        u = self.need()
        me = u['username']
        PRESENCE[me] = time.time()
        tnow = time.time()
        if seg == ['call', 'poll'] and method == 'GET':
            with SIG_LOCK:
                items = [m for m in SIGNALS.pop(me, []) if tnow - m['t'] < 90]
            return self.reply({'signals': items})
        if seg == ['call', 'signal'] and method == 'POST':
            d = self.body()
            to = str(d.get('to') or '')
            kind = str(d.get('kind') or '')
            if kind not in ('offer', 'answer', 'decline', 'hangup', 'busy') or to == me:
                raise ApiError(400, 'Bad call message.')
            c = conn()
            try:
                r = c.execute("SELECT username FROM users WHERE username=? AND role!='disabled'", (to,)).fetchone()
            finally:
                c.close()
            if not r:
                raise ApiError(404, 'That person is not available.')
            sdp = str(d.get('sdp') or '')
            if len(sdp) > 40000:
                raise ApiError(413, 'Too large.')
            msg = {'from': me, 'name': u['name'], 'kind': kind, 'callId': str(d.get('callId') or '')[:40], 'sdp': sdp, 't': tnow}
            with SIG_LOCK:
                q = [m for m in SIGNALS.get(to, []) if tnow - m['t'] < 90][-30:]
                q.append(msg)
                SIGNALS[to] = q
            return self.reply({'ok': True})
        raise ApiError(404, 'Not found.')

    def users(self, method, seg):
        u = self.need('admin')
        c = conn()
        try:
            if len(seg) == 1 and method == 'GET':
                rows = [dict(r) for r in c.execute('SELECT username,name,role,modules,created,last_login FROM users ORDER BY username')]
                for r in rows:
                    r['modules'] = mods_from_db(r['modules'])
                return self.reply({'users': rows, 'module_keys': MODULE_KEYS})
            if len(seg) == 1 and method == 'POST':
                d = self.body()
                name_ = norm_user(d.get('username'))
                if not USER_RE.match(name_):
                    raise ApiError(400, 'Username: 2-32 letters, numbers, dot, dash or underscore.')
                full = str(d.get('name') or '').strip()[:80] or name_
                role = d.get('role')
                pw = str(d.get('password') or '')
                if role not in ROLES:
                    raise ApiError(400, 'Choose a role.')
                if len(pw) < 8:
                    raise ApiError(400, 'Password must be at least 8 characters.')
                if c.execute('SELECT 1 FROM users WHERE username=?', (name_,)).fetchone():
                    raise ApiError(409, 'That username is already taken.')
                c.execute('INSERT INTO users(username,name,role,pw,created,modules) VALUES(?,?,?,?,?,?)', (name_, full, role, hash_pw(pw), now(), clean_mods(d.get('modules'))))
                audit(c, u['username'], 'user added', '%s (%s)' % (name_, role))
                c.commit()
                return self.reply({'ok': True})
            if len(seg) == 2 and method in ('PATCH', 'DELETE'):
                target = norm_user(seg[1])
                r = c.execute('SELECT * FROM users WHERE username=?', (target,)).fetchone()
                if not r:
                    raise ApiError(404, 'No such user.')
                admins = c.execute("SELECT COUNT(*) FROM users WHERE role='admin'").fetchone()[0]
                if method == 'DELETE':
                    if target == u['username']:
                        raise ApiError(400, 'You cannot delete your own account.')
                    if r['role'] == 'admin' and admins <= 1:
                        raise ApiError(400, 'Cannot delete the last administrator.')
                    c.execute('DELETE FROM users WHERE username=?', (target,))
                    c.execute('DELETE FROM sessions WHERE username=?', (target,))
                    audit(c, u['username'], 'user deleted', target)
                    c.commit()
                    return self.reply({'ok': True})
                d = self.body()
                name_ = str(d.get('name') if d.get('name') is not None else r['name']).strip()[:80] or r['name']
                role = d.get('role') if d.get('role') is not None else r['role']
                if role not in ROLES:
                    raise ApiError(400, 'Choose a role.')
                if r['role'] == 'admin' and role != 'admin' and admins <= 1:
                    raise ApiError(400, 'There must be at least one administrator.')
                pwhash = r['pw']
                changed_pw = False
                if d.get('password'):
                    if len(str(d['password'])) < 8:
                        raise ApiError(400, 'Password must be at least 8 characters.')
                    pwhash = hash_pw(str(d['password']))
                    changed_pw = True
                mods = clean_mods(d['modules']) if 'modules' in d else r['modules']
                c.execute('UPDATE users SET name=?,role=?,pw=?,modules=? WHERE username=?', (name_, role, pwhash, mods, target))
                if changed_pw or role == 'disabled':
                    c.execute('DELETE FROM sessions WHERE username=?', (target,))
                audit(c, u['username'], 'user edited', '%s role=%s apps=%s%s' % (target, role, mods or 'all', ' +password' if changed_pw else ''))
                c.commit()
                return self.reply({'ok': True})
        finally:
            c.close()
        raise ApiError(404, 'Not found.')

    def download_backup(self):
        os.makedirs(BK, exist_ok=True)
        tmp = os.path.join(BK, '_download.tmp')
        src = sqlite3.connect(DB)
        out = sqlite3.connect(tmp)
        try:
            src.backup(out)
        finally:
            out.close()
            src.close()
        try:
            with open(tmp, 'rb') as f:
                raw = f.read()
        finally:
            os.remove(tmp)
        self.send_response(200)
        self.send_header('Content-Type', 'application/octet-stream')
        self.send_header('Content-Length', str(len(raw)))
        self.send_header('Content-Disposition', 'attachment; filename="tmo-backup-%s.db"' % datetime.date.today().isoformat())
        self.send_header('Cache-Control', 'no-store')
        self.end_headers()
        self.wfile.write(raw)


# --------------------------------------------------------------------- CLI
def ask_password(prompt='Password (at least 8 characters): '):
    while True:
        try:
            p1 = getpass.getpass(prompt)
            p2 = getpass.getpass('Type it again: ')
        except Exception:
            p1 = input(prompt)
            p2 = input('Type it again: ')
        if len(p1) < 8:
            print('Too short. Use at least 8 characters.')
        elif p1 != p2:
            print("They don't match. Try again.")
        else:
            return p1


def add_user(username, role='staff', full=None):
    username = norm_user(username)
    if not USER_RE.match(username):
        print('Username: 2-32 letters, numbers, dot, dash or underscore.')
        return False
    if role not in ROLES:
        print('Role must be one of:', ', '.join(ROLES))
        return False
    c = conn()
    if c.execute('SELECT 1 FROM users WHERE username=?', (username,)).fetchone():
        print('That username already exists.')
        c.close()
        return False
    full = full or input('Full name (shown on screen) [%s]: ' % username).strip() or username
    pw = ask_password()
    c.execute('INSERT INTO users(username,name,role,pw,created) VALUES(?,?,?,?,?)', (username, full, role, hash_pw(pw), now()))
    audit(c, 'console', 'user added', '%s (%s)' % (username, role))
    c.commit()
    c.close()
    print('Account created:', username, '(%s)' % role)
    return True


def first_run():
    print('\n=== First-time setup: create the administrator account ===')
    while True:
        u = input('Admin username [admin]: ').strip() or 'admin'
        if add_user(u, 'admin'):
            break
    print()


def lan_ips():
    ips = set()
    try:
        for ip in socket.gethostbyname_ex(socket.gethostname())[2]:
            ips.add(ip)
    except Exception:
        pass
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.connect(('10.255.255.255', 1))
        ips.add(s.getsockname()[0])
        s.close()
    except Exception:
        pass
    return sorted(i for i in ips if not i.startswith('127.'))


def cli(args):
    cmd = args[0]
    if cmd == 'adduser' and len(args) >= 2:
        add_user(args[1], args[2] if len(args) > 2 else 'staff')
    elif cmd == 'passwd' and len(args) >= 2:
        u = norm_user(args[1])
        c = conn()
        if not c.execute('SELECT 1 FROM users WHERE username=?', (u,)).fetchone():
            print('No such user.')
        else:
            c.execute('UPDATE users SET pw=? WHERE username=?', (hash_pw(ask_password('New password: ')), u))
            c.execute('DELETE FROM sessions WHERE username=?', (u,))
            c.commit()
            print('Password changed.')
        c.close()
    elif cmd == 'users':
        c = conn()
        for r in c.execute('SELECT username,name,role FROM users ORDER BY username'):
            print('%-20s %-10s %s' % (r['username'], r['role'], r['name']))
        c.close()
    elif cmd == 'backup':
        print('Backup saved:', make_backup(manual=True))
    else:
        print(__doc__)


def main():
    args = sys.argv[1:]
    init_db()
    if args:
        return cli(args)
    c = conn()
    nusers = c.execute('SELECT COUNT(*) FROM users').fetchone()[0]
    c.close()
    if nusers == 0:
        if sys.stdin and sys.stdin.isatty():
            first_run()
        else:
            print('No accounts yet. Double-click serve.bat once and follow the questions to create the first administrator.')
    port = int(CFG['port'])
    try:
        httpd = ThreadingHTTPServer(('0.0.0.0', port), functools.partial(H, directory=ROOT))
    except OSError as e:
        print('Could not start on port %d: %s' % (port, e))
        print('Is the server already running in another window? Close it and try again.')
        sys.exit(1)
    httpd.daemon_threads = True
    secure = None
    if os.path.exists(CERT) and os.path.exists(KEY) and int(CFG.get('https_port') or 0):
        try:
            import ssl
            sctx = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
            sctx.load_cert_chain(CERT, KEY)
            secure = ThreadingHTTPServer(('0.0.0.0', int(CFG['https_port'])), functools.partial(H, directory=ROOT))
            secure.socket = sctx.wrap_socket(secure.socket, server_side=True)
            secure.daemon_threads = True
            threading.Thread(target=secure.serve_forever, daemon=True).start()
        except Exception as e:
            secure = None
            print('Secure (https) copy did not start:', e)
    threading.Thread(target=backup_loop, daemon=True).start()
    print('TMO Cuyo Admin Hub is running.  (Keep this window open; close it to stop.)')
    print('  On this PC:        http://localhost:%d/' % port)
    for ip in lan_ips():
        print('  Other devices:     http://%s:%d/' % (ip, port))
    if secure:
        for ip in ['localhost'] + lan_ips():
            print('  Secure (calls):    https://%s:%d/' % (ip, int(CFG['https_port'])))
    print('  Data file:         %s' % DB)
    print('  Backups:           %s%s' % (BK, ('  +  ' + CFG['backup_dir']) if CFG.get('backup_dir') else ''))
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        print('\nStopped.')


if __name__ == '__main__':
    main()
