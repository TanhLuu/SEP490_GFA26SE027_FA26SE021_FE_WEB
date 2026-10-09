import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { DocumentUpload } from '@/features/company/components/DocumentFiles';
import { documentFileError } from '@/features/company/components/documentFileRules';
const mocks = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock('@/core/api', () => ({ apiRequest: mocks.request, apiDownload: vi.fn() }));
describe('Binary application evidence', () => {
  it('uploads bytes with the selected requirement and version rather than caller object keys', async () => {
    mocks.request.mockResolvedValue({});
    const reload = vi.fn();
    const user = userEvent.setup();
    render(
      <DocumentUpload
        path="/company-membership/api/membership-applications/app"
        version={7}
        requirements={[
          {
            applicationRequirementId: 'requirement',
            requirementTypeSnapshot: 'DOCUMENT',
            requirementNameSnapshot: 'License',
            isRequiredSnapshot: true,
          },
        ]}
        onUploaded={reload}
      />,
    );
    await user.selectOptions(screen.getByLabelText('Yêu cầu tài liệu'), 'requirement');
    await user.upload(
      screen.getByLabelText('Tệp tài liệu'),
      new File(['%PDF-1.7 evidence'], 'evidence.pdf', { type: 'application/pdf' }),
    );
    const submit = screen.getByRole('button', { name: 'Tải tài liệu lên' });
    expect(submit).toBeEnabled();
    expect((screen.getByLabelText('Tệp tài liệu') as HTMLInputElement).files).toHaveLength(1);
    const form = submit.closest('form');
    if (!form) throw new Error('Upload form missing');
    fireEvent.submit(form);
    await waitFor(() => expect(reload).toHaveBeenCalled());
    const call = mocks.request.mock.calls[0];
    if (!call) throw new Error('Upload request missing');
    const [path, options] = call;
    expect(path).toContain('/documents/upload');
    expect(options.method).toBe('POST');
    expect(options.replayOnUnauthorized).toBe(false);
    expect(options.body.get('version')).toBe('7');
    expect(options.body.get('applicationRequirementId')).toBe('requirement');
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
