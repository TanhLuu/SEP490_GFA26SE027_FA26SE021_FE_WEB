import { Navigate } from 'react-router';
import { networkingPaths } from '../../networkingPaths';

/** Existing bookmarks enter the business post workspace. */
export function NetworkingHomePage() {
  return <Navigate to={networkingPaths.needs} replace />;
}
