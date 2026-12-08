import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { expect, test } from 'vitest';
import { MobilePaymentReturnPage } from '@/features/payment/pages/MobilePaymentReturnPage';

const id = 'b4028978-5aa9-5815-b9ea-b247f4d583f3';
test.each(['return', 'cancel'])('mobile %s fallback opens only the fixed Android app', (path) => {
  render(
    <MemoryRouter
      initialEntries={[
        `/payment/mobile/${path}?paymentIntentId=${id}&status=PAID&returnPath=https://evil.test`,
      ]}
    >
      <MobilePaymentReturnPage />
    </MemoryRouter>,
  );
  expect(screen.getByRole('link', { name: 'Mở ứng dụng BizConnect' })).toHaveAttribute(
    'href',
    `intent://bizsep490.xyz/payment/mobile/${path}?paymentIntentId=${id}#Intent;scheme=https;package=vn.bizconnect.bizconnect_mobile;end`,
  );
  expect(screen.getByText(/Ứng dụng sẽ kiểm tra kết quả/)).toBeInTheDocument();
});
test('missing or invalid transaction never produces an app link', () => {
  render(
    <MemoryRouter initialEntries={['/payment/mobile/return?paymentIntentId=invalid']}>
      <MobilePaymentReturnPage />
    </MemoryRouter>,
  );
  expect(screen.queryByRole('link')).not.toBeInTheDocument();
  expect(screen.getByRole('alert')).toBeInTheDocument();
});
