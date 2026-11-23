# IAM operator bootstrap and first password

Source: IAM AuthenticationController / InitialPasswordService / MfaChallengeTokens.

Only an operator command can create the first SYSTEM SUPER_ADMIN at PLATFORM scope.
API startup never creates that account, including in Development. Public registration
continues to identify BUSINESS_OWNER; this does not grant SUPER_ADMIN permissions.
Existing accounts are not promoted or reset by bootstrap.

Login remains POST /iam/api/auth/login via Gateway. For MustChangePassword=true,
HTTP 200 returns authenticationStatus=PASSWORD_CHANGE_REQUIRED, mfaChallengeToken,
challengeExpiresAt, availableMethods=[PASSWORD_CHANGE]. No access/refresh token exists.
The legacy mfaChallengeToken property is retained for compatibility; its signed purpose
is PASSWORD_CHANGE and it cannot be used for MFA or as bearer authorization.

POST /iam/api/auth/initial-password accepts { challengeToken, newPassword }.
204 means password replaced, flag cleared, stamp rotated and all sessions revoked.
400: password policy or PASSWORD_UNCHANGED. 401: invalid/expired/consumed challenge,
ineligible account/session/device/stamp. The request is rate-limited. No secret response.
Login again with the new password, then complete mandatory SUPER_ADMIN MFA.

Web keeps the challenge and new password in component/session memory only; it never
persists them. Failure preserves the draft; success clears it and returns to login.
The existing login challenge route also hosts this first-password step. Applies to
all IAM temporary credentials, including a provisioned Association Administrator.
No database schema change or migration.
