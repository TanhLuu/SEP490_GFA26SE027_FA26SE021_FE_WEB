import { Navigate, useLocation } from 'react-router';
import { useAuth, useAuthSession } from '@/core/auth';
import { Button } from '@/shared/ui';
import { authPaths } from '../authPaths';
import { AuthCard } from '../components/AuthCard';
import { MfaEnrollmentFlow } from '../components/MfaEnrollmentFlow';
import { MfaVerifyForm } from '../components/MfaVerifyForm';

export function MfaChallengePage() {
  const session = useAuthSession();
  const { pendingChallenge } = useAuth();
  const location = useLocation();

  // The challenge lives in memory only; a reload or direct visit starts over at login.
  if (!pendingChallenge) return <Navigate to={authPaths.login} replace state={location.state} />;

  const restart = () => session.cancelChallenge();
  const enrolling = pendingChallenge.kind === 'enroll';

  return (
    <AuthCard
      title={enrolling ? 'Thiết lập xác thực hai lớp' : 'Xác thực hai lớp'}
      description={enrolling ? undefined : 'Nhập mã từ ứng dụng xác thực để hoàn tất đăng nhập.'}
      footer={
        <Button variant="ghost" onClick={restart}>
          Quay lại đăng nhập
        </Button>
      }
    >
      {enrolling ? (
        <MfaEnrollmentFlow challenge={pendingChallenge} onRestart={restart} />
      ) : (
        <MfaVerifyForm challenge={pendingChallenge} onRestart={restart} />
      )}
    </AuthCard>
  );
}
