import { screen, waitFor, within } from '@testing-library/react';
import { beforeEach, expect, it } from 'vitest';
import { createMemoryStore } from '@/core/storage';
import { persistedSession, renderApp } from '../helpers/renderApp';
import { installIamServer, signedInHandlers } from '../mocks/iamServer';
const path = '/company-membership/api/admin/registration-document-types';
const legal = {
  documentTypeId: '11111111-1111-4111-8111-111111111111',
  code: 'LEGAL',
  name: 'Giấy chứng nhận đăng ký doanh nghiệp',
  status: 'ACTIVE',
  isRequired: true,
  version: 0,
};
const optional = {
  documentTypeId: '22222222-2222-4222-8222-222222222222',
  code: 'DOC_DYNAMIC',
  name: 'Giấy phép kinh doanh',
  description: 'Bản rõ nét',
  status: 'ACTIVE',
  isRequired: false,
  version: 3,
};
let server: ReturnType<typeof installIamServer>;
beforeEach(() => {
  server = installIamServer({
    ...signedInHandlers(),
    'GET /iam/api/accounts/me/permissions': () => ({
      status: 200,
      body: {
        scopeType: 'PLATFORM',
        scopeId: null,
        roles: [{ code: 'SUPER_ADMIN', type: 'SYSTEM' }],
        permissions: [],
        mfaVerified: true,
      },
    }),
    [`GET ${path}`]: () => ({
      status: 200,
      body: { items: [legal, optional], page: 1, pageSize: 20, total: 2 },
    }),
  });
});
function open() {
  const storage = createMemoryStore();
  persistedSession(storage);
  return renderApp('/admin/registration-document-types', {
    storage,
    accessContext: {
      status: 'resolved',
      role: 'SUPER_ADMIN',
      scopeType: 'PLATFORM',
      scopeId: null,
    },
  });
}
it('creates a named type without requiring a handwritten code or exposing required metadata', async () => {
  server.on(`POST ${path}`, () => ({
    status: 201,
    body: { ...optional, name: 'Giấy phép môi trường' },
  }));
  const { user } = open();
  await screen.findByText(legal.name);
  await user.click(screen.getByRole('button', { name: 'Thêm loại giấy tờ' }));
  const dialog = screen.getByRole('dialog');
  expect(within(dialog).queryByLabelText(/^Mã/)).not.toBeInTheDocument();
  await user.type(within(dialog).getByLabelText(/^Tên loại giấy tờ/), 'Giấy phép môi trường');
  await user.click(within(dialog).getByRole('button', { name: 'Lưu' }));
  await waitFor(() => expect(server.callsTo(`POST ${path}`)).toHaveLength(1));
  expect(server.callsTo(`POST ${path}`)[0]?.body).toEqual({
    name: 'Giấy phép môi trường',
    description: null,
    status: 'ACTIVE',
    isRequired: false,
  });
});
it('protects required types and keeps a used optional type when deletion is refused', async () => {
  server.on(`DELETE ${path}/${optional.documentTypeId}`, () => ({
    status: 409,
    body: { code: 'DOCUMENT_TYPE_IN_USE' },
  }));
  const { user } = open();
  const legalCard = (await screen.findByText(legal.name)).closest('li');
  if (!legalCard) throw Error('Missing card');
  expect(within(legalCard).queryByRole('button', { name: 'Xóa' })).not.toBeInTheDocument();
  const optionalCard = screen.getByText(optional.name).closest('li');
  if (!optionalCard) throw Error('Missing card');
  await user.click(within(optionalCard).getByRole('button', { name: 'Xóa' }));
  await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Xóa' }));
  expect(await screen.findByText(/Loại giấy tờ đã có trong hồ sơ/)).toBeInTheDocument();
  expect(server.callsTo(`DELETE ${path}/${optional.documentTypeId}`)[0]?.body).toEqual({
    version: 3,
  });
  expect(screen.getByText(optional.name)).toBeInTheDocument();
});
it('updates using the loaded version and offers status changes only for optional types', async () => {
  server.on(`PUT ${path}/${optional.documentTypeId}`, () => ({
    status: 200,
    body: { ...optional, status: 'INACTIVE', version: 4 },
  }));
  const { user } = open();
  const card = (await screen.findByText(optional.name)).closest('li');
  if (!card) throw Error('Missing card');
  await user.click(within(card).getByRole('button', { name: 'Chỉnh sửa' }));
  await user.selectOptions(screen.getByLabelText('Sử dụng'), 'INACTIVE');
  await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Lưu' }));
  await waitFor(() =>
    expect(server.callsTo(`PUT ${path}/${optional.documentTypeId}`)).toHaveLength(1),
  );
  expect(server.callsTo(`PUT ${path}/${optional.documentTypeId}`)[0]?.body).toMatchObject({
    version: 3,
    status: 'INACTIVE',
  });
});

it('lets SA require any type and remove the certificate requirement', async () => {
  server.on(`POST ${path}`, () => ({ status: 201, body: { ...optional, isRequired: true } }));
  const { user } = open();
  await screen.findByText(legal.name);
  await user.click(screen.getByRole('button', { name: 'Thêm loại giấy tờ' }));
  await user.type(screen.getByLabelText(/^Tên loại giấy tờ/), 'Giấy xác nhận bắt buộc');
  await user.click(screen.getByRole('checkbox', { name: /Bắt buộc khi nộp hồ sơ/ }));
  expect(screen.getByLabelText('Sử dụng')).toBeDisabled();
  await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Lưu' }));
  await waitFor(() => expect(server.callsTo(`POST ${path}`)).toHaveLength(1));
  expect(server.callsTo(`POST ${path}`)[0]?.body).toMatchObject({
    isRequired: true,
    status: 'ACTIVE',
  });
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  const card = screen.getByText(legal.name).closest('li');
  if (!card) throw Error('Missing card');
  await user.click(within(card).getByRole('button', { name: 'Chỉnh sửa' }));
  expect(screen.getByRole('checkbox', { name: /Bắt buộc khi nộp hồ sơ/ })).toBeChecked();
  expect(screen.getByRole('checkbox', { name: /Bắt buộc khi nộp hồ sơ/ })).toBeEnabled();
  server.on(`PUT ${path}/${legal.documentTypeId}`, () => ({
    status: 200,
    body: { ...legal, isRequired: false, version: 1 },
  }));
  await user.click(screen.getByRole('checkbox', { name: /Bắt buộc khi nộp hồ sơ/ }));
  await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Lưu' }));
  await waitFor(() =>
    expect(server.callsTo(`PUT ${path}/${legal.documentTypeId}`)).toHaveLength(1),
  );
  expect(server.callsTo(`PUT ${path}/${legal.documentTypeId}`)[0]?.body).toMatchObject({
    isRequired: false,
    version: 0,
  });
});
