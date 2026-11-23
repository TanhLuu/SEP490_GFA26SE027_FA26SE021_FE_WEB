import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { AppError } from '@/core/errors';
import { SurveyResponsesPanel } from '@/features/community/components/SurveyResponses';
import { surveyApi } from '@/features/community/api/surveyApi';
import type { SurveyDto } from '@/features/community/model/contracts';

afterEach(() => vi.restoreAllMocks());
const survey: SurveyDto = {
  surveyId: 'survey',
  tenantId: 'tenant',
  title: 'Khảo sát',
  status: 'CLOSED',
  anonymousResponse: false,
  description: null,
  opensAt: null,
  closesAt: null,
  createdAt: '2026-11-17T00:00:00Z',
  createdByAccountId: 'admin',
  audiences: [],
  questions: [
    {
      questionId: 'text',
      questionText: 'Ý kiến',
      questionType: 'TEXT',
      isRequired: false,
      sortOrder: 0,
      options: [],
    },
    {
      questionId: 'number',
      questionText: 'Số lượng',
      questionType: 'NUMBER',
      isRequired: false,
      sortOrder: 1,
      options: [],
    },
    {
      questionId: 'choice',
      questionText: 'Lựa chọn',
      questionType: 'SINGLE_CHOICE',
      isRequired: false,
      sortOrder: 2,
      options: [{ optionId: 'yes', optionText: 'Đồng ý', sortOrder: 0 }],
    },
  ],
};
const page = {
  totalCount: 1,
  page: 1,
  pageSize: 20,
  items: [
    {
      responseId: 'response',
      accountId: 'sender',
      companyId: 'company',
      companyName: 'Doanh nghiệp mẫu',
      accountName: 'Người gửi mẫu',
      submittedAt: '2026-11-17T10:00:00Z',
      answers: [
        { questionId: 'text', textValue: 'Nội dung góp ý', numberValue: null, optionIds: [] },
        { questionId: 'number', textValue: null, numberValue: 0, optionIds: [] },
        { questionId: 'choice', textValue: null, numberValue: null, optionIds: ['yes'] },
      ],
    },
  ],
};

test('anonymous surveys do not request or render identifiable responses', () => {
  const read = vi.spyOn(surveyApi, 'responses');
  render(
    <SurveyResponsesPanel tenantId="tenant" survey={{ ...survey, anonymousResponse: true }} />,
  );
  expect(read).not.toHaveBeenCalled();
  expect(screen.queryByText('Phản hồi chi tiết')).not.toBeInTheDocument();
});

test('identified responses show actual sender, company, text, zero and option labels', async () => {
  vi.spyOn(surveyApi, 'responses').mockResolvedValue(page);
  const { rerender } = render(<SurveyResponsesPanel tenantId="tenant" survey={survey} />);
  expect(await screen.findByText('Người gửi mẫu')).toBeVisible();
  expect(screen.getByText('Doanh nghiệp mẫu')).toBeVisible();
  // Answers open in a dialog from the response row.
  fireEvent.click(screen.getByRole('button', { name: 'Xem phản hồi của Doanh nghiệp mẫu' }));
  const answers = await screen.findByRole('dialog', { name: 'Phản hồi của Doanh nghiệp mẫu' });
  expect(within(answers).getByText('Nội dung góp ý')).toBeVisible();
  expect(within(answers).getByText('0')).toBeVisible();
  expect(within(answers).getByText('Đồng ý')).toBeVisible();
  rerender(
    <SurveyResponsesPanel tenantId="tenant" survey={{ ...survey, anonymousResponse: true }} />,
  );
  expect(screen.queryByText('Người gửi mẫu')).not.toBeInTheDocument();
});

test('revoking permission hides previously loaded respondent identities', async () => {
  const read = vi
    .spyOn(surveyApi, 'responses')
    .mockResolvedValueOnce(page)
    .mockRejectedValue(new AppError({ category: 'forbidden', status: 403 }));
  render(<SurveyResponsesPanel tenantId="tenant" survey={survey} />);
  expect(await screen.findByText('Người gửi mẫu')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Làm mới' }));
  await waitFor(() => expect(read).toHaveBeenCalledTimes(2));
  await waitFor(() => expect(screen.queryByText('Người gửi mẫu')).not.toBeInTheDocument());
});
