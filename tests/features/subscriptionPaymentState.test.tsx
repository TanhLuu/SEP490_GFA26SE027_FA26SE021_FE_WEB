import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { expect, it, vi } from 'vitest';
import {
  billingApi,
  platformApi,
  subscriptionStatus,
  type Subscription,
} from '@/features/platform';
import { SubscriptionPage } from '@/features/subscription/pages/SubscriptionPage';
import { SubscriptionRenewalDialog } from '@/features/subscription/components/SubscriptionRenewalDialog';
import { AppError } from '@/core/errors';
import type { SubscriptionRenewalPreview } from '@/features/platform';

function renewalPreview(): SubscriptionRenewalPreview {
  const configuration = {
    planId: 'plan',
    planVersionId: 'version',
    versionNo: 1,
    priceAmount: 10000,
    billingPeriod: 'MONTHLY' as const,
    effectiveFrom: '2026-01-01T00:00:00Z',
    effectiveTo: null,
    createdAt: '2026-01-01T00:00:00Z',
    features: [],
    quotas: [],
  };
  return {
    subscriptionId: 'current',
    planName: 'Gói đang dùng',
    currentConfiguration: configuration,
    renewalConfiguration: {
      ...configuration,
      planVersionId: 'renewal-version',
      priceAmount: 12000,
      features: [
        {
          featureId: 'members',
          code: 'MEMBERSHIP_ACTIVATION',
          name: 'Quản lý hội viên',
          status: 'ACTIVE',
        },
      ],
    },
    priceChanged: true,
    benefitsChanged: true,
    startsAt: '2027-01-01T00:00:00Z',
    endsAt: '2027-02-01T00:00:00Z',
  };
}

vi.mock('@/core/auth', async (original) => ({
  ...(await original<typeof import('@/core/auth')>()),
  useAuth: () => ({
    accessContext: { status: 'resolved', role: 'ASSOCIATION_ADMIN', scopeType: 'TENANT' },
  }),
}));
vi.mock('@/features/tenant', async (original) => ({
  ...(await original<typeof import('@/features/tenant')>()),
  useTenantId: () => '22222222-2222-4222-8222-222222222222',
}));
vi.mock('@/features/tenant/model/useTenantPermission', () => ({ useTenantPermission: () => true }));
vi.mock('@/features/subscription/components/TermPayment', () => ({
  TermPayment: () => <span>Thông tin hóa đơn</span>,
}));
vi.mock('@/features/payment/model/usePlatformPaymentChannel', () => ({
  usePlatformPaymentChannel: () => ({ status: 'success', data: { available: false } }),
}));

it.each([
  { paid: true, operation: 'CHANGE_PLAN', immediate: false },
  { paid: false, operation: 'CHANGE_PLAN', immediate: true },
  { paid: true, operation: 'RENEW', immediate: false },
  { paid: null, operation: 'INITIAL', immediate: false },
  { paid: true, operation: 'CHANGE_PLAN', immediate: true },
] as const)(
  'shows safe purchase actions for $operation, pending paid=$paid, immediate=$immediate',
  async ({ paid, operation, immediate }) => {
    const now = Date.now();
    const current: Subscription = {
      subscriptionId: 'current',
      tenantId: '22222222-2222-4222-8222-222222222222',
      planVersion: {
        planId: 'plan',
        planVersionId: 'version',
        versionNo: 1,
        priceAmount: 10000,
        billingPeriod: 'MONTHLY',
      },
      status: 'ACTIVE',
      startsAt: new Date(now - 86400000).toISOString(),
      endsAt: new Date(now + 30 * 86400000).toISOString(),
      billingInvoiceId: 'current-invoice',
      createdAt: new Date(now).toISOString(),
      updatedAt: new Date(now).toISOString(),
      operation: 'INITIAL',
      cancelledAt: null,
      paymentVerified: true,
      tenantOperational: true,
    };
    const next: Subscription = {
      ...current,
      subscriptionId: 'next',
      status: 'PENDING_PAYMENT',
      operation,
      startsAt: current.endsAt,
      endsAt: new Date(now + 60 * 86400000).toISOString(),
      billingInvoiceId: paid ? 'paid-invoice' : null,
      paymentVerified: paid === true,
      activatesImmediatelyOnPayment: immediate,
    };
    vi.spyOn(platformApi, 'currentSubscription').mockResolvedValue(current);
    const history = paid === null ? [current] : [current, next];
    vi.spyOn(platformApi, 'subscriptionHistory').mockResolvedValue(history);
    vi.spyOn(platformApi, 'subscriptions').mockResolvedValue({
      items: history,
      page: 1,
      pageSize: 10,
      totalCount: history.length,
      totalPages: 1,
    });
    vi.spyOn(platformApi, 'listPlans').mockResolvedValue([]);
    const activate = vi
      .spyOn(platformApi, 'activateSubscriptionNow')
      .mockResolvedValue({ ...next, status: 'ACTIVE' });
    render(
      <MemoryRouter>
        <SubscriptionPage />
      </MemoryRouter>,
    );
    await waitFor(() => expect(platformApi.subscriptionHistory).toHaveBeenCalled());
    await screen.findAllByText('Đã xác nhận');
    expect(screen.queryByText('Loại kỳ')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Hủy khi hết kỳ' })).not.toBeInTheDocument();
    if (paid === null) {
      const quote = renewalPreview();
      vi.spyOn(platformApi, 'renewalPreview').mockResolvedValue(quote);
      const renew = vi
        .spyOn(platformApi, 'renewSubscription')
        .mockResolvedValue({ subscription: next, warnings: [] });
      await waitFor(() =>
        expect(screen.getByRole('button', { name: 'Gia hạn gói hiện tại' })).toBeEnabled(),
      );
      expect(screen.getByRole('button', { name: 'Đổi gói ngay' })).toBeEnabled();
      expect(screen.queryByRole('button', { name: 'Hủy yêu cầu' })).not.toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'Gia hạn gói hiện tại' }));
      const dialog = within(screen.getByRole('dialog', { name: 'Gia hạn gói đang sử dụng' }));
      await dialog.findByText(quote.planName);
      expect(dialog.queryByRole('combobox')).not.toBeInTheDocument();
      expect(dialog.getByText('Giá kỳ trước')).toBeInTheDocument();
      expect(dialog.getByText('Giá kỳ gia hạn')).toBeInTheDocument();
      expect(dialog.getByText('Gói có thay đổi so với kỳ đã mua')).toBeInTheDocument();
      expect(dialog.getByText('Quản lý hội viên')).toBeInTheDocument();
      expect(renew).not.toHaveBeenCalled();
      fireEvent.click(dialog.getByRole('button', { name: 'Xác nhận gia hạn' }));
      await waitFor(() =>
        expect(renew).toHaveBeenCalledExactlyOnceWith(
          current.tenantId,
          quote.renewalConfiguration.planVersionId,
          quote.subscriptionId,
          expect.any(AbortSignal),
        ),
      );
      return;
    }
    await screen.findByRole('heading', {
      name:
        operation === 'RENEW'
          ? /^Gia hạn đã thanh toán — áp dụng từ/
          : immediate
            ? paid
              ? 'Đổi gói ngay — đang cập nhật'
              : 'Đổi gói ngay — chờ thanh toán'
            : 'Gói đã thanh toán — chờ áp dụng',
    });
    expect(
      screen.getAllByText(paid ? 'Đã thanh toán – chờ hiệu lực' : 'Chờ thanh toán'),
    ).toHaveLength(2);
    expect(screen.getByRole('button', { name: 'Gia hạn gói hiện tại' })).toBeDisabled();
    if (paid && operation === 'RENEW')
      expect(screen.getByRole('button', { name: 'Đổi gói ngay' })).toBeEnabled();
    else expect(screen.getByRole('button', { name: 'Đổi gói ngay' })).toBeDisabled();
    if (paid) {
      expect(screen.queryByRole('button', { name: 'Hủy yêu cầu' })).not.toBeInTheDocument();
      expect(screen.queryByText(/hãy thanh toán hoặc hủy kỳ đó/)).not.toBeInTheDocument();
      if (operation === 'RENEW') {
        expect(screen.getByText(/Đã gia hạn đến/)).toBeInTheDocument();
        expect(
          screen.getByRole('button', { name: 'Áp dụng gói đã thanh toán ngay' }),
        ).toBeEnabled();
        expect(screen.getByText(/trước ngày đó vẫn dùng hạn mức hiện tại/)).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Đổi gói ngay' }));
        const dialog = screen.getByRole('dialog', { name: 'Áp dụng gói đã thanh toán ngay?' });
        expect(dialog).toHaveTextContent('Bạn sẽ dùng đúng phiên bản gói đã thanh toán');
        expect(dialog).toHaveTextContent('Thời gian sử dụng còn lại không được hoàn tiền');
        expect(activate).not.toHaveBeenCalled();
        fireEvent.click(within(dialog).getByRole('button', { name: 'Hủy' }));
        expect(activate).not.toHaveBeenCalled();
        fireEvent.click(screen.getByRole('button', { name: 'Áp dụng gói đã thanh toán ngay' }));
        fireEvent.click(screen.getByRole('button', { name: 'Xác nhận áp dụng ngay' }));
        await waitFor(() =>
          expect(activate).toHaveBeenCalledExactlyOnceWith(
            next.tenantId,
            next.subscriptionId,
            expect.any(AbortSignal),
          ),
        );
        return;
      }
      if (immediate) {
        expect(screen.getByText(/không cần bấm kích hoạt thêm/)).toBeInTheDocument();
        expect(
          screen.queryByRole('button', { name: 'Áp dụng gói đã thanh toán ngay' }),
        ).not.toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Cập nhật trạng thái' }));
        await waitFor(() => expect(platformApi.currentSubscription).toHaveBeenCalledTimes(2));
        expect(activate).not.toHaveBeenCalled();
        return;
      }
      expect(screen.getByText(/Kỳ kế tiếp đã được thanh toán, bắt đầu từ/)).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'Áp dụng gói đã thanh toán ngay' }));
      expect(
        screen.getByRole('dialog', { name: 'Áp dụng gói đã thanh toán ngay?' }),
      ).toHaveTextContent(
        'Thời gian sử dụng còn lại không được hoàn tiền hoặc chuyển sang gói mới.',
      );
      expect(activate).not.toHaveBeenCalled();
      fireEvent.click(screen.getByRole('button', { name: 'Xác nhận áp dụng ngay' }));
      await waitFor(() =>
        expect(activate).toHaveBeenCalledExactlyOnceWith(
          next.tenantId,
          next.subscriptionId,
          expect.any(AbortSignal),
        ),
      );
    } else {
      expect(screen.getByRole('button', { name: 'Hủy yêu cầu' })).toBeEnabled();
      expect(screen.getByText(/Đây là yêu cầu đổi gói ngay/)).toBeInTheDocument();
      expect(
        screen.queryByRole('button', { name: 'Áp dụng gói đã thanh toán ngay' }),
      ).not.toBeInTheDocument();
    }
    expect(next.status).toBe('PENDING_PAYMENT');
  },
);

it('shows the paid invoice without an outstanding balance or another payment action', async () => {
  const { TermPayment } = await vi.importActual<
    typeof import('@/features/subscription/components/TermPayment')
  >('@/features/subscription/components/TermPayment');
  vi.spyOn(billingApi, 'subscriptionInvoices').mockResolvedValue({
    items: [
      {
        invoiceId: 'invoice',
        invoiceNumber: 'INV-PAID',
        tenantId: 'tenant',
        sourceType: 'PLATFORM_SUBSCRIPTION',
        sourceId: 'term',
        payerType: 'TENANT',
        payerId: 'tenant',
        payeeType: 'PLATFORM',
        payeeId: null,
        subtotal: 10000,
        totalAmount: 10000,
        paidAmount: 10000,
        status: 'PAID',
        issuedAt: null,
        dueAt: null,
        version: 1,
      },
    ],
    pageNumber: 1,
    pageSize: 20,
    total: 1,
  });
  render(
    <MemoryRouter>
      <TermPayment tenantId="tenant" subscriptionId="term" onSettled={vi.fn()} />
    </MemoryRouter>,
  );
  await screen.findByText('INV-PAID');
  expect(screen.getByText('Đã thanh toán')).toBeInTheDocument();
  expect(screen.getByText('Tổng tiền')).toBeInTheDocument();
  expect(screen.queryByText('Còn lại')).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /Thanh toán/ })).not.toBeInTheDocument();
});

it.each(['unavailable', 'changed'] as const)(
  'renewal handles %s without selecting or silently buying a different configuration',
  async (scenario) => {
    const quote = renewalPreview();
    const updated = {
      ...quote,
      renewalConfiguration: {
        ...quote.renewalConfiguration,
        planVersionId: 'updated-version',
        priceAmount: 15000,
      },
    };
    const load = vi.spyOn(platformApi, 'renewalPreview');
    const purchase = vi.spyOn(platformApi, 'renewSubscription');
    const onPurchased = vi.fn();
    const onChangePlan = vi.fn();
    if (scenario === 'unavailable')
      load.mockRejectedValue(
        new AppError({
          category: 'validation',
          status: 400,
          code: 'SUBSCRIPTION_RENEWAL_UNAVAILABLE',
        }),
      );
    else {
      load.mockResolvedValueOnce(quote).mockResolvedValue(updated);
      purchase.mockRejectedValueOnce(new AppError({ category: 'conflict', status: 409 }));
    }
    render(
      <SubscriptionRenewalDialog
        tenantId="tenant"
        onCancel={vi.fn()}
        onPurchased={onPurchased}
        onChangePlan={onChangePlan}
      />,
    );
    expect(screen.getByRole('button', { name: 'Xác nhận gia hạn' })).toBeDisabled();
    if (scenario === 'unavailable') {
      await screen.findByText(/Gói hiện tại đã ngừng bán/);
      expect(screen.getByRole('button', { name: 'Xác nhận gia hạn' })).toBeDisabled();
      fireEvent.click(screen.getByRole('button', { name: 'Chọn gói khác' }));
      expect(onChangePlan).toHaveBeenCalledOnce();
      expect(purchase).not.toHaveBeenCalled();
    } else {
      await screen.findByText(quote.planName);
      fireEvent.click(screen.getByRole('button', { name: 'Xác nhận gia hạn' }));
      await waitFor(() => expect(load).toHaveBeenCalledTimes(2));
      await waitFor(() =>
        expect(screen.getByRole('button', { name: 'Xác nhận gia hạn' })).toBeEnabled(),
      );
      expect(screen.getByText(/Gói hoặc kỳ đăng ký đã thay đổi/)).toBeInTheDocument();
      expect(purchase).toHaveBeenCalledTimes(1);
      expect(onPurchased).not.toHaveBeenCalled();
      fireEvent.click(screen.getByRole('button', { name: 'Xác nhận gia hạn' }));
      await waitFor(() =>
        expect(purchase).toHaveBeenLastCalledWith(
          'tenant',
          'updated-version',
          quote.subscriptionId,
          expect.any(AbortSignal),
        ),
      );
    }
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
  },
);

it('keeps activation, expiry and cancellation distinct from payment confirmation', () => {
  expect(subscriptionStatus('PENDING_PAYMENT', true, 'INITIAL').label).toBe(
    'Đã thanh toán – chờ kích hoạt',
  );
  expect(subscriptionStatus('ACTIVE', true).label).toBe('Đang hiệu lực');
  expect(subscriptionStatus('EXPIRED', true).label).toBe('Hết hạn');
  expect(subscriptionStatus('CANCELLED', true).label).toBe('Đã hủy');
});
