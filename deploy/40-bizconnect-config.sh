#!/bin/sh
# Writes /config.js, read by src/core/config/env.ts, from the container environment.
set -eu
domains=$(printf '%s' "${BIZCONNECT_TENANT_BASE_DOMAINS:-}" | tr -cd 'A-Za-z0-9.,-')
printf 'window.__BIZCONNECT_CONFIG__ = { tenantBaseDomains: "%s" };\n' "$domains" > /usr/share/nginx/html/config.js

# Only configured apex hosts get the prerendered platform homepage. Association subdomains
# and every application route retain index.html; they must not inherit the platform canonical.
printf '' > /etc/nginx/bizconnect-marketing-hosts.map
first_domain=''
for domain in $(printf '%s' "$domains" | tr ',' ' '); do
    case "$domain" in .*|*..*|-*|*-) continue ;; esac
    printf '%s marketing.html;\n' "$domain" >> /etc/nginx/bizconnect-marketing-hosts.map
    if [ -z "$first_domain" ]; then first_domain="$domain"; fi
done
if [ -n "$first_domain" ] && [ -f /usr/share/nginx/html/marketing.html ]; then
    origin="https://$first_domain"
    # Keep an immutable template so restarts with another domain never retain an old canonical.
    if [ ! -f /etc/nginx/bizconnect-marketing.template ]; then
        cp /usr/share/nginx/html/marketing.html /etc/nginx/bizconnect-marketing.template
    fi
    sed "s|__BIZCONNECT_ORIGIN__|$origin|g" /etc/nginx/bizconnect-marketing.template > /usr/share/nginx/html/marketing.html
fi
