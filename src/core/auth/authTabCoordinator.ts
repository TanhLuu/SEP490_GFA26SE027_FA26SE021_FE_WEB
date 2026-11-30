import { PERSISTED_SESSION_KEY } from './tokenStore';

export interface AuthTabCoordinator {
  exclusive<T>(operation: () => Promise<T>): Promise<T>;
  subscribe(listener: () => void): () => void;
}

/** Coordinates refresh-token mutations, never transports or persists access tokens. */
export function createAuthTabCoordinator(): AuthTabCoordinator {
  return {
    exclusive(operation) {
      // An unlocked fallback can reuse a refresh token and cause IAM to revoke the session.
      if (!navigator.locks) {
        return Promise.reject(
          new Error('Session coordination requires HTTPS or localhost and Web Locks.'),
        );
      }
      return navigator.locks.request('bizconnect.iam.session', operation);
    },
    subscribe(listener) {
      const onStorage = (event: StorageEvent) => {
        if (
          event.storageArea === window.localStorage &&
          (event.key === PERSISTED_SESSION_KEY || event.key === null)
        )
          listener();
      };
      window.addEventListener('storage', onStorage);
      // Reconcile tabs restored from the back/forward cache or suspended in the background.
      window.addEventListener('pageshow', listener);
      window.addEventListener('focus', listener);
      return () => {
        window.removeEventListener('storage', onStorage);
        window.removeEventListener('pageshow', listener);
        window.removeEventListener('focus', listener);
      };
    },
  };
}
