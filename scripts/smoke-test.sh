#!/usr/bin/env bash
# Smoke test a deployed (or emulated) copy of the site.
# Usage: scripts/smoke-test.sh <base-url>   e.g. https://www.fuori.co.uk or http://localhost:5050
set -euo pipefail

base="${1:?usage: $0 <base-url>}"
base="${base%/}"
failures=0

pass() { echo "ok   $1"; }
fail() { echo "FAIL $1"; failures=$((failures + 1)); }

status() { curl -sSL -o /dev/null -w '%{http_code}' --retry 3 --retry-all-errors "$1"; }
headers() { curl -sSL -D - -o /dev/null --retry 3 --retry-all-errors "$1"; }
page() { curl -sSL --retry 3 --retry-all-errors "$base$1"; }

check_status() {
  local path="$1" want="$2" got
  got="$(status "$base$path")" || got="error"
  if [[ "$got" == "$want" ]]; then pass "$path -> $got"; else fail "$path -> $got (expected $want)"; fi
}

check_header() {
  local path="$1" pattern="$2"
  if grep -qiE "^$pattern" <<<"$(headers "$base$path")"; then pass "$path has $pattern"; else fail "$path missing $pattern"; fi
}

check_status / 200
check_status /privacy 200
check_status /robots.txt 200
check_status /sitemap.xml 200
check_status /favicon.svg 200
check_status /og-image.png 200
check_status /does-not-exist 404

check_header / "content-security-policy: default-src 'self'"
check_header / "content-security-policy: .*script-src 'self' https://static\.cloudflareinsights\.com"
check_header / "content-security-policy: .*connect-src 'self' https://cloudflareinsights\.com"
check_header / "strict-transport-security: max-age="
check_header / "x-content-type-options: nosniff"
check_header / "referrer-policy:"
check_header / "permissions-policy:"
check_header /favicon.svg "cache-control: public, max-age=86400"

# Pages revalidate on every visit, so a deploy shows up straight away.
check_header / "cache-control: no-cache"
check_header /privacy "cache-control: no-cache"

# CSS and JS have content-hashed names (styles.ABCD1234.css), so read the names from the pages that link to them.
# The 404 page is the only one with the game script.
assets="$({ page /; page /does-not-exist; } | grep -oE '(src|href)="/[a-z-]+\.[A-Z0-9]{8}\.(css|js)"' | cut -d'"' -f2 | sort -u || true)"
for name in styles winter theme-toggle put-it-back; do
  grep -qE "^/$name\.[A-Z0-9]{8}\.(css|js)$" <<<"$assets" && pass "pages link to hashed $name" || fail "no page links to a hashed $name"
done
for path in $assets; do
  check_status "$path" 200
  check_header "$path" "cache-control: public, max-age=31536000, immutable"
done

if ((failures > 0)); then
  echo "$failures check(s) failed against $base"
  exit 1
fi
echo "All checks passed against $base"
