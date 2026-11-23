/**
 * Authenticated application entry. The router resolves it to the account's application area from
 * the IAM access context (app/router/landing.ts). Links that mean "go to my workspace" use this
 * path instead of re-implementing role routing.
 */
export const APP_ENTRY_PATH = '/app';
