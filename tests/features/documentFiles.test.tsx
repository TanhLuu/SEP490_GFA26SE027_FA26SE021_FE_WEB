import { legalType } from '../mocks/registrationDocuments';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DocumentUpload } from '@/features/company/components/DocumentFiles';
import { documentFileError } from '@/features/company/components/documentFileRules';
const types = [
  { ...legalType, code: 'LEGAL_DYNAMIC', name: 'Giấy đăng ký động' },
  { ...legalType, code: 'DOC_OPTIONAL', name: 'Giấy phép', isRequired: false },
];
const mocks = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock('@/core/api', () => ({ apiRequest: mocks.request, apiDownload: vi.fn() }));
describe('Binary application evidence', () => {
  beforeEach(() => {
    mocks.request.mockReset();
  });
  it('uploads bytes with the selected catalog type and version rather than caller object keys', async () => {
    mocks.request.mockResolvedValue({});
    const reload = vi.fn();
    const user = userEvent.setup();
    render(
      <DocumentUpload
        catalogTypes={types}
        path="/company-membership/api/business-registrations/reg"
        version={7}
        onUploaded={reload}
      />,
    );
    await user.selectOptions(screen.getByLabelText('Loại giấy tờ'), 'DOC_OPTIONAL');
    await user.upload(
      screen.getByLabelText('Tệp tài liệu'),
      new File(['%PDF-1.7 evidence'], 'evidence.pdf', { type: 'application/pdf' }),
    );
    const submit = screen.getByRole('button', { name: 'Tải tài liệu lên' });
    expect(submit).toBeEnabled();
    expect(screen.getByText('evidence.pdf')).toBeInTheDocument();
    expect(screen.getByText(/Chưa tải lên/)).toBeInTheDocument();
    await user.click(submit);
    await waitFor(() => expect(reload).toHaveBeenCalled());
    const call = mocks.request.mock.calls[0];
    if (!call) throw new Error('Upload request missing');
    const [path, options] = call;
    expect(path).toContain('/documents/upload');
    expect(options.method).toBe('POST');
    expect(options.replayOnUnauthorized).toBe(false);
    expect(options.body.get('version')).toBe('7');
    expect(options.body.get('documentType')).toBe('DOC_OPTIONAL');
    expect(options.body.has('applicationRequirementId')).toBe(false);
    expect(options.body.get('file')).toBeInstanceOf(File);
    expect(options.body.has('objectKey')).toBe(false);
  });
  it('rejects an empty or unsupported file before any upload', () => {
    expect(
      documentFileError(new File([], 'empty.pdf', { type: 'application/pdf' })),
    ).not.toBeNull();
    expect(
      documentFileError(new File(['script'], 'bad.html', { type: 'text/html' })),
    ).not.toBeNull();
  });
});

it('rejects an unsupported dragged file and leaves uploading disabled', async () => {
  const user = userEvent.setup();
  render(
    <DocumentUpload
      catalogTypes={types}
      path="/registrations/draft"
      version={3}
      onUploaded={vi.fn()}
    />,
  );
  const dropZone = screen.getByLabelText('Tệp tài liệu').closest('label');
  if (!dropZone) throw new Error('Upload area missing');
  fireEvent.drop(dropZone, {
    dataTransfer: { files: [new File(['bad'], 'bad.html', { type: 'text/html' })] },
  });
  expect(screen.getByRole('alert')).toHaveTextContent('Chỉ chấp nhận PDF, PNG hoặc JPEG.');
  const submit = screen.getByRole('button', { name: 'Tải tài liệu lên' });
  expect(submit).toBeDisabled();
  await user.click(submit);
  expect(mocks.request).not.toHaveBeenCalled();
});

it('uploads a dropped file once, prevents a second request while busy and reports completion', async () => {
  mocks.request.mockReset();
  let finishUpload: () => void = () => undefined;
  mocks.request.mockImplementation(
    () =>
      new Promise<void>((resolve) => {
        finishUpload = resolve;
      }),
  );
  const reload = vi.fn();
  const busy = vi.fn();
  const user = userEvent.setup();
  render(
    <DocumentUpload
      catalogTypes={types}
      path="/registrations/draft"
      version={3}

      onUploaded={reload}
      onBusyChange={busy}
    />,
  );
  const dropZone = screen.getByLabelText('Tệp tài liệu').closest('label');
  if (!dropZone) throw new Error('Upload area missing');
  const file = new File(['%PDF evidence'], 'dropped.pdf', { type: 'application/pdf' });
  fireEvent.drop(dropZone, { dataTransfer: { files: [file] } });
  const submit = screen.getByRole('button', { name: 'Tải tài liệu lên' });
  await user.click(submit);
  expect(busy).toHaveBeenLastCalledWith(true);
  expect(submit).toBeDisabled();
  await user.click(submit);
  expect(mocks.request).toHaveBeenCalledTimes(1);
  expect(mocks.request.mock.calls[0]?.[1].body.get('file')).toBe(file);
  expect(mocks.request.mock.calls[0]?.[1].body.get('version')).toBe('3');
  finishUpload();
  await waitFor(() => expect(reload).toHaveBeenCalledTimes(1));
  await waitFor(() => expect(busy).toHaveBeenLastCalledWith(false));
  expect(screen.queryByText('dropped.pdf')).not.toBeInTheDocument();
});
