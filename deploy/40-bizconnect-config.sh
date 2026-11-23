#!/bin/sh
# Writes /config.js, read by src/core/config/env.ts, from the container environment.
set -eu
domains=$(printf '%s' "${BIZCONNECT_TENANT_BASE_DOMAINS:-}" | tr -cd 'A-Za-z0-9.,-')
printf 'window.__BIZCONNECT_CONFIG__ = { tenantBaseDomains: "%s" };\n' "$domains" > /usr/share/nginx/html/config.js
