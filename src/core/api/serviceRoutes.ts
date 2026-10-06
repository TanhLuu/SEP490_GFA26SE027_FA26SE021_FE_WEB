/**
 * API Gateway route prefixes (gateway/ocelot.json upstream templates). Service paths are relative
 * to the Gateway origin configured in app/config.
 */
const IAM_PREFIX = '/iam';

export function iamPath(path: `/api/${string}`): string {
  return `${IAM_PREFIX}${path}`;
}
