import ipaddress
import socket
import urllib.error
import urllib.request
from urllib.parse import urlparse


def is_url_allowed(url):
    """Перевіряє, що URL має схему http(s), не містить credentials і не веде на приватні IP."""
    try:
        parsed = urlparse(url)
    except ValueError:
        return False
    if parsed.scheme not in ('http', 'https'):
        return False
    if not parsed.hostname:
        return False
    if parsed.username or parsed.password:
        return False
    try:
        infos = socket.getaddrinfo(parsed.hostname, None, type=socket.SOCK_STREAM)
    except (socket.gaierror, UnicodeError):
        return False
    for info in infos:
        ip_str = info[4][0]
        try:
            ip = ipaddress.ip_address(ip_str)
        except ValueError:
            continue
        if (
            ip.is_private
            or ip.is_loopback
            or ip.is_link_local
            or ip.is_multicast
            or ip.is_reserved
            or ip.is_unspecified
        ):
            return False
    return True


def build_safe_opener():
    """HTTP-клієнт із перевіркою SSRF перед кожним редіректом (макс. 3 переходи)."""

    class _SafeRedirectHandler(urllib.request.HTTPRedirectHandler):
        max_redirects = 3

        def __init__(self):
            self._hops = 0

        def redirect_request(self, req, fp, code, msg, headers, newurl):
            self._hops += 1
            if self._hops > self.max_redirects:
                raise urllib.error.HTTPError(
                    newurl, code, 'Too many redirects', headers, fp
                )
            if not is_url_allowed(newurl):
                raise urllib.error.URLError('Redirect to disallowed address')
            return super().redirect_request(req, fp, code, msg, headers, newurl)

    return urllib.request.build_opener(_SafeRedirectHandler())


def check_url(url):
    """Перевіряє доступність URL (HEAD з fallback на GET, таймаут 5с, SSRF-захист)."""
    try:
        if urlparse(url).scheme not in ('http', 'https'):
            return {'ok': False, 'status': 0}
    except ValueError:
        return {'ok': False, 'status': 0}
    if not is_url_allowed(url):
        return {'ok': False, 'status': 0}
    headers = {'User-Agent': 'WorldLog/1.0 link-check', 'Range': 'bytes=0-0'}
    for method in ('HEAD', 'GET'):
        try:
            req = urllib.request.Request(url, method=method, headers=headers)
            opener = build_safe_opener()
            with opener.open(req, timeout=5) as resp:
                code = resp.getcode()
                if 200 <= code < 400:
                    return {'ok': True, 'status': code}
                if method == 'HEAD':
                    continue
                return {'ok': False, 'status': code}
        except Exception:
            if method == 'HEAD':
                continue
            return {'ok': False, 'status': 0}
    return {'ok': False, 'status': 0}
