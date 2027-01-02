"""Creates the secure (https) certificate for the office server, so browsers show the padlock.
      python make-cert.py                       (adds this PC's own addresses)
      python make-cert.py 100.80.104.1          (optionally add more addresses, e.g. the Tailscale one)
It makes a small private "TMO Hub" certificate authority (once) and a server certificate signed by it.
Each office PC installs tmo-hub-ca.crt ONE time; after that the padlock shows and there is no warning.
Re-running this later keeps the same authority, so PCs that already trust it keep working.
Private keys stay in the data folder of this PC. Needs:  pip install cryptography
"""
import datetime
import ipaddress
import os
import socket
import sys

from cryptography import x509
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import rsa
from cryptography.x509.oid import ExtendedKeyUsageOID, NameOID

ROOT = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(ROOT, 'data')
os.makedirs(DATA, exist_ok=True)
P = lambda n: os.path.join(DATA, n)
now = datetime.datetime.now(datetime.timezone.utc)
PEM = serialization.Encoding.PEM
RAW = serialization.PrivateFormat.TraditionalOpenSSL


def save_key(path, key):
    with open(path, 'wb') as f:
        f.write(key.private_bytes(PEM, RAW, serialization.NoEncryption()))


# ---- 1) the office certificate authority (made once, reused afterwards)
if os.path.exists(P('ca.pem')) and os.path.exists(P('ca-key.pem')):
    ca_cert = x509.load_pem_x509_certificate(open(P('ca.pem'), 'rb').read())
    ca_key = serialization.load_pem_private_key(open(P('ca-key.pem'), 'rb').read(), None)
    print('Using the existing TMO Hub authority.')
else:
    ca_key = rsa.generate_private_key(public_exponent=65537, key_size=3072)
    ca_name = x509.Name([x509.NameAttribute(NameOID.COMMON_NAME, 'TMO Cuyo Admin Hub Local CA'),
                         x509.NameAttribute(NameOID.ORGANIZATION_NAME, 'PPA TMO Cuyo')])
    ca_cert = (x509.CertificateBuilder().subject_name(ca_name).issuer_name(ca_name).public_key(ca_key.public_key())
               .serial_number(x509.random_serial_number()).not_valid_before(now - datetime.timedelta(days=1))
               .not_valid_after(now + datetime.timedelta(days=3650))
               .add_extension(x509.BasicConstraints(ca=True, path_length=0), critical=True)
               .add_extension(x509.KeyUsage(digital_signature=True, key_cert_sign=True, crl_sign=True, content_commitment=False,
                                            key_encipherment=False, data_encipherment=False, key_agreement=False,
                                            encipher_only=False, decipher_only=False), critical=True)
               .add_extension(x509.SubjectKeyIdentifier.from_public_key(ca_key.public_key()), critical=False)
               .sign(ca_key, hashes.SHA256()))
    save_key(P('ca-key.pem'), ca_key)
    open(P('ca.pem'), 'wb').write(ca_cert.public_bytes(PEM))
    print('Created the TMO Hub authority.')

# ---- 2) this server's certificate, signed by it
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
san = [x509.DNSName(n) for n in names] + [x509.IPAddress(ipaddress.ip_address(i)) for i in sorted(ips)]
cert = (x509.CertificateBuilder()
        .subject_name(x509.Name([x509.NameAttribute(NameOID.COMMON_NAME, 'TMO Cuyo Admin Hub')]))
        .issuer_name(ca_cert.subject).public_key(key.public_key())
        .serial_number(x509.random_serial_number()).not_valid_before(now - datetime.timedelta(days=1))
        .not_valid_after(now + datetime.timedelta(days=800))
        .add_extension(x509.SubjectAlternativeName(san), critical=False)
        .add_extension(x509.BasicConstraints(ca=False, path_length=None), critical=True)
        .add_extension(x509.KeyUsage(digital_signature=True, key_encipherment=True, content_commitment=False, data_encipherment=False,
                                     key_agreement=False, key_cert_sign=False, crl_sign=False, encipher_only=False, decipher_only=False), critical=True)
        .add_extension(x509.ExtendedKeyUsage([ExtendedKeyUsageOID.SERVER_AUTH]), critical=False)
        .add_extension(x509.AuthorityKeyIdentifier.from_issuer_public_key(ca_key.public_key()), critical=False)
        .sign(ca_key, hashes.SHA256()))
save_key(P('key.pem'), key)
open(P('cert.pem'), 'wb').write(cert.public_bytes(PEM))

# ---- 3) the public file each PC installs once (safe to share: it holds no secrets)
open(os.path.join(ROOT, 'tmo-hub-ca.crt'), 'wb').write(ca_cert.public_bytes(PEM))
print('Server certificate created for:', ', '.join(names + sorted(ips)))
print('Valid for about 2 years. Re-run this command then (the PCs keep trusting the same authority).')
print('Restart the server. Then install tmo-hub-ca.crt once on each PC (see SETUP-LOCAL.md).')
