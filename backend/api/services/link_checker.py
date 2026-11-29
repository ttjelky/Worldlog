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


# Реалістичні заголовки зменшують хибні блокування на Cloudflare / Modrinth / Wiki.gg.
_BASE_HEADERS = {
    'User-Agent': (
        'Mozilla/5.0 (compatible; WorldLogLinkCheck/1.0; +https://worldlog.app)'
    ),
    'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
    'Accept-Language': 'uk,en;q=0.8',
}
# 401/403/429 означають, що сайт працює, але захищений авторизацією чи антиботом (WAF/Cloudflare).
_ALIVE_PROTECTED_STATUSES = {401, 403, 429}


def check_url(url, timeout=3):
    """Перевіряє доступність URL (HEAD з fallback на GET, таймаут 3с, SSRF-захист)."""
    try:
        if urlparse(url).scheme not in ('http', 'https'):
            return {'ok': False, 'status': 0}
    except ValueError:
        return {'ok': False, 'status': 0}
    if not is_url_allowed(url):
        return {'ok': False, 'status': 0}

    last_status = 0
    for method in ('HEAD', 'GET'):
        headers = dict(_BASE_HEADERS)
        if method == 'GET':
            headers['Range'] = 'bytes=0-1023'
        try:
            req = urllib.request.Request(url, method=method, headers=headers)
            opener = build_safe_opener()
            with opener.open(req, timeout=timeout) as resp:
                code = resp.getcode() or 200
                if 200 <= code < 400:
                    return {'ok': True, 'status': code}
                last_status = code
                if method == 'HEAD':
                    continue
                return {'ok': False, 'status': code}
        except urllib.error.HTTPError as exc:
            code = getattr(exc, 'code', 0) or 0
            last_status = code
            if method == 'HEAD':
                # Багато сайтів відхиляють HEAD (403/405/501) — пробуємо GET.
                continue
            if code in _ALIVE_PROTECTED_STATUSES:
                return {'ok': True, 'status': code, 'protected': True}
            return {'ok': False, 'status': code}
        except Exception:
            if method == 'HEAD':
                continue
            return {'ok': False, 'status': last_status}
    return {'ok': False, 'status': last_status}
