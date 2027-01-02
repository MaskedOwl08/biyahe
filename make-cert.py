"""Creates the secure (https) certificate for voice calls.  Run once on the server PC:
      python make-cert.py                       (adds this PC's own addresses)
      python make-cert.py 100.80.104.1          (optionally add more addresses, e.g. the Tailscale one)
It writes data\\cert.pem and data\\key.pem. The private key is created here and never leaves this PC.
Needs:  pip install cryptography
"""
import datetime
import ipaddress
import os
import socket
import sys

from cryptography import x509
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import rsa
from cryptography.x509.oid import NameOID

ROOT = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(ROOT, 'data')
os.makedirs(DATA, exist_ok=True)

ips = {'127.0.0.1'}
try:
    for info in socket.getaddrinfo(socket.gethostname(), None, socket.AF_INET):
        ips.add(info[4][0])
except Exception:
    pass
try:
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    s.connect(('10.255.255.255', 1))
    ips.add(s.getsockname()[0])
    s.close()
except Exception:
    pass
for a in sys.argv[1:]:
    try:
        ips.add(str(ipaddress.ip_address(a)))
    except ValueError:
        print('Skipping "%s": not an IP address.' % a)

names = ['localhost', socket.gethostname()]
key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
subject = x509.Name([x509.NameAttribute(NameOID.COMMON_NAME, 'TMO Cuyo Admin Hub'),
                     x509.NameAttribute(NameOID.ORGANIZATION_NAME, 'PPA TMO Cuyo')])
san = [x509.DNSName(n) for n in names] + [x509.IPAddress(ipaddress.ip_address(i)) for i in sorted(ips)]
now = datetime.datetime.now(datetime.timezone.utc)
cert = (x509.CertificateBuilder().subject_name(subject).issuer_name(subject).public_key(key.public_key())
        .serial_number(x509.random_serial_number()).not_valid_before(now - datetime.timedelta(days=1))
        .not_valid_after(now + datetime.timedelta(days=3650))
        .add_extension(x509.SubjectAlternativeName(san), critical=False)
        .add_extension(x509.BasicConstraints(ca=False, path_length=None), critical=True)
        .sign(key, hashes.SHA256()))
with open(os.path.join(DATA, 'key.pem'), 'wb') as f:
    f.write(key.private_bytes(serialization.Encoding.PEM, serialization.PrivateFormat.TraditionalOpenSSL, serialization.NoEncryption()))
with open(os.path.join(DATA, 'cert.pem'), 'wb') as f:
    f.write(cert.public_bytes(serialization.Encoding.PEM))
print('Certificate created for:', ', '.join(names + sorted(ips)))
print('Valid for 10 years. Restart the server to use it.')
