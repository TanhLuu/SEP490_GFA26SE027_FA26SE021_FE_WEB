import { legalType } from '../mocks/registrationDocuments';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DocumentUpload } from '@/features/company/components/DocumentFiles';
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
  it('offers only document types that do not already have a file and re-enables a type after deletion', () => {
    const props = {
      catalogTypes: types,
      path: '/company-membership/api/business-registrations/reg',
      version: 1,
      onUploaded: vi.fn(),
    };
    const view = render(<DocumentUpload {...props} uploadedTypes={['LEGAL_DYNAMIC']} />);
    expect(screen.queryByRole('option', { name: /Giấy đăng ký động/ })).not.toBeInTheDocument();
    expect(screen.getByText('Giấy phép')).toBeInTheDocument();
    view.rerender(<DocumentUpload {...props} uploadedTypes={['LEGAL_DYNAMIC', 'DOC_OPTIONAL']} />);
    expect(screen.getByLabelText('Tệp tài liệu')).toBeDisabled();
    expect(screen.getByText(/Các loại giấy tờ hiện có đã được tải đủ/)).toBeInTheDocument();
    view.rerender(<DocumentUpload {...props} uploadedTypes={['DOC_OPTIONAL']} />);
    expect(screen.getByText(/Giấy đăng ký động/)).toBeInTheDocument();
    expect(screen.getByLabelText('Tệp tài liệu')).toBeEnabled();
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
});
