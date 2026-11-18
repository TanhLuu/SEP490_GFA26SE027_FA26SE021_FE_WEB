import { useEffect, useRef, useState } from 'react';
import { Alert, Button, Icon, PageHeader } from '@/shared/ui';
import { useBusinessCommunity, type BusinessCommunity } from '@/features/community';

import { useResource } from '@/shared/hooks/useResource';
import { normalizeError } from '@/core/errors';
import {
  assistantApi,
  type AssistantCitation,
  type AssistantReadCoverage,
  type AssistantProgress,
} from '../api/aiAssistantApi';
import { AssistantDocumentControl } from '../components/AssistantDocumentControl';
import { AssistantAnswerContent } from '../components/AssistantAnswerContent';
import { BusinessWorkspaceHero } from '@/shared/ui/BusinessWorkspaceHero';
interface ChatMessage {
  role: string;
  text: string;
  disclaimer?: string;
  citations?: AssistantCitation[];
  readCoverage?: AssistantReadCoverage | null;
}
const denialMessages: Record<string, string> = {
  MEMBERSHIP_BENEFIT_LIMIT_REACHED:
    'Đã hết hạn mức câu hỏi AI. Xem gói hội viên hoặc liên hệ hiệp hội để gia hạn, nâng cấp.',
  MEMBERSHIP_BENEFIT_NOT_INCLUDED: 'Gói hội viên hiện tại chưa bao gồm trợ lý AI.',
  MEMBERSHIP_NOT_ACTIVE: 'Bạn cần có tư cách hội viên và gói đang hiệu lực để dùng trợ lý AI.',
  ACTIVE_MEMBERSHIP_REQUIRED: 'Tư cách hội viên tại hiệp hội này chưa hoạt động.',
  ACTIVE_COMPANY_REQUIRED: 'Doanh nghiệp cần đang hoạt động để dùng trợ lý AI.',
};
export function BusinessAiAssistantPage() {
  const scope = useBusinessCommunity();
  return <Assistant key={`${scope.companyId}:${scope.current.tenantId}`} scope={scope} />;
}
function Assistant({ scope }: { scope: BusinessCommunity }) {
  const { companyId: company, current, associations, select } = scope;
  const tenant = current.tenantId;
  const policy = useResource(
    (signal) => assistantApi.policy(company, tenant, signal),
    [company, tenant],
  );
  const benefits = useResource(
    current.membershipStatus === 'ACTIVE'
      ? (signal) => assistantApi.benefits(company, tenant, signal)
      : null,
    [company, tenant],
  );
  const documents = useResource(
    (signal) => assistantApi.documents(company, tenant, signal),
    [company, tenant],
  );
  const [selectedDocuments, setSelectedDocuments] = useState<string[] | null>(null);
  const documentScopeReady =
    !documents.loading &&
    !documents.error &&
    !!documents.data?.length &&
    (selectedDocuments === null ||
      selectedDocuments.every((id) => documents.data?.some((d) => d.documentId === id)));
  const [restriction, setRestriction] = useState('');
  const benefit = benefits.data?.allowances?.find(
    (item) => item.fieldName === 'aiQuestionsPerMonth',
  );
  const accessMessage =
    current.membershipStatus !== 'ACTIVE'
      ? denialMessages.ACTIVE_MEMBERSHIP_REQUIRED
      : restriction ||
        (benefits.error
          ? denialMessages[benefits.error.code ?? ''] ||
            'Chưa kiểm tra được quyền dùng AI. Vui lòng thử lại.'
          : benefits.loading || !benefits.data
            ? 'Đang kiểm tra quyền dùng AI…'
            : !benefit || benefit.limit === 0
              ? denialMessages.MEMBERSHIP_BENEFIT_NOT_INCLUDED
              : benefit.remaining !== null && benefit.remaining < 1
                ? denialMessages.MEMBERSHIP_BENEFIT_LIMIT_REACHED
                : '');
  const maximum = benefits.data?.maxQuestionChars;
  const [conversation, setConversation] = useState<string>();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const tooLong = maximum !== undefined && draft.length > maximum;
  const [busy, setBusy] = useState(false);
  const [scopeLocked, setScopeLocked] = useState(false);
  const [progress, setProgress] = useState<AssistantProgress>();
  const [pending, setPending] = useState<string | null>(null);
  const log = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [messages.length, pending]);
  const [error, setError] = useState('');
  const attempt = useRef<{ text: string; id: string } | null>(null);
  const active = useRef(true);
  const request = useRef<AbortController | null>(null);
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
      request.current?.abort();
    };
  }, []);
  async function send() {
    if (
      busy ||
      request.current ||
      accessMessage ||
      !documentScopeReady ||
      tooLong ||
      !maximum ||
      !draft.trim()
    )
      return;
    const controller = new AbortController();
    request.current = controller;
    const text = draft.trim();
    if (attempt.current?.text !== text) attempt.current = { text, id: crypto.randomUUID() };
    const requestId = attempt.current.id;
    setBusy(true);
    setProgress(undefined);
    setError('');
    try {
      let id = conversation;
      if (!id) {
        const created = await assistantApi.start(company, tenant, {
          replayOnUnauthorized: false,
          signal: controller.signal,
        });
        if (!active.current) return;
        id = created.conversationId;
        setConversation(id);
      }
      setScopeLocked(true);
      setPending(text);
      // A provider delta is not an approved answer, including during a rolling backend update.
      const answer = await assistantApi.ask(
        company,
        tenant,
        id,
        text,
        requestId,
        {
          replayOnUnauthorized: false,
          signal: controller.signal,
        },
        (value) => {
          if (active.current && request.current === controller) setProgress(value);
        },
        selectedDocuments,
      );
      if (!active.current) return;
      if (answer.status === 'FAILED' || answer.status === 'CANCELLED') {
        attempt.current = null;
        setScopeLocked(false);
      }
      const answerText = answer.content;
      if (answer.status !== 'SUCCEEDED' || !answerText) {
        setError(
          'Yêu cầu chưa có câu trả lời. Giữ nguyên nội dung để kiểm tra lại, không gửi liên tục.',
        );
        return;
      }
      setMessages((old) => [
        ...old,
        { role: 'Bạn', text },
        {
          role: 'Trợ lý AI',
          text: answerText,
          disclaimer: answer.disclaimer,
          citations: answer.noEvidence ? [] : (answer.citations ?? []),
          readCoverage: answer.readCoverage,
        },
      ]);
      setDraft('');
      attempt.current = null;
      setScopeLocked(false);
    } catch (error) {
      if (controller.signal.aborted || !active.current) return;
      const denial = denialMessages[normalizeError(error).code ?? ''];
      if (denial) {
        attempt.current = null;
        setScopeLocked(false);
        setRestriction(denial);
        benefits.reload();
      }
      const code = normalizeError(error).code;
      if (
        code === 'AI_DOCUMENT_SELECTION_UNAVAILABLE' ||
        code === 'AI_DOCUMENT_SELECTION_REQUIRED'
      ) {
        attempt.current = null;
        setScopeLocked(false);
        documents.reload();
        setError('Tài liệu đã thay đổi hoặc không còn được phép đọc. Vui lòng chọn lại tài liệu.');
      } else if (code === 'AI_QUESTION_TOO_LONG') {
        attempt.current = null;
        setScopeLocked(false);
        benefits.reload();
        setError('AI_QUESTION_TOO_LONG');
      } else if (code === 'AI_BUSY' || code === 'AI_RATE_LIMITED') {
        attempt.current = null;
        setScopeLocked(false);
        setError(
          code === 'AI_BUSY'
            ? 'Hệ thống AI đang bận, vui lòng thử lại sau.'
            : 'Thao tác quá nhanh, vui lòng thử lại sau ít phút.',
        );
      } else if (code === 'AI_OUTPUT_TRUNCATED') {
        attempt.current = null;
        setScopeLocked(false);
        setError(
          'AI chưa trả lời trọn vẹn trong giới hạn hiện tại. Hãy chia câu hỏi thành từng ý hoặc yêu cầu tóm tắt ngắn hơn. Nội dung bạn nhập vẫn được giữ.',
        );
      } else if (
        code === 'AI_ASSISTANT_INVALID_RESPONSE' ||
        code === 'ASSISTANT_INVALID_RESPONSE'
      ) {
        attempt.current = null;
        setScopeLocked(false);
        setError('AI chưa tạo được câu trả lời tiếng Việt phù hợp. Bạn có thể gửi lại câu hỏi.');
      } else if (!denial) {
        setError('Chưa thể trả lời. Vui lòng thử lại. Nội dung đã nhập được giữ nguyên.');
      }
    } finally {
      if (request.current === controller) request.current = null;
      if (active.current) {
        setPending(null);
        setProgress(undefined);
        setBusy(false);
        benefits.reload();
      }
    }
  }
  async function reset(preserveDraft = false): Promise<boolean> {
    if (request.current) return false;
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    setProgress(undefined);
    setError('');
    try {
      if (conversation)
        await assistantApi.close(company, tenant, conversation, {
          replayOnUnauthorized: false,
          signal: controller.signal,
        });
      if (!active.current) return false;
      setConversation(undefined);
      setMessages([]);
      if (!preserveDraft) setDraft('');
      attempt.current = null;
      setScopeLocked(false);
      return true;
    } catch {
      if (active.current && !controller.signal.aborted)
        setError('Chưa kết thúc được cuộc trò chuyện. Vui lòng thử lại.');
      return false;
    } finally {
      if (request.current === controller) request.current = null;
      if (active.current) setBusy(false);
    }
  }
  async function selectDocuments(ids: string[] | null): Promise<boolean> {
    if (
      busy ||
      request.current ||
      scopeLocked ||
      documents.loading ||
      documents.error ||
      !documents.data?.length
    )
      return false;
    if (
      ids &&
      (!ids.length ||
        ids.length > 5 ||
        ids.some((id) => !documents.data?.some((d) => d.documentId === id)))
    )
      return false;
    const next = ids && ids.length !== documents.data.length ? [...new Set(ids)].sort() : null;
    if (
      JSON.stringify(next) ===
      JSON.stringify(selectedDocuments ? [...selectedDocuments].sort() : null)
    )
      return true;
    if (!(await reset(true))) return false;
    setSelectedDocuments(next);
    return true;
  }
  const disclaimer =
    [...messages].reverse().find((item) => item.disclaimer)?.disclaimer ?? policy.data?.disclaimer;
  return (
    <div className="biz-trade-page biz-trade-ai flex h-[calc(100dvh-6rem)] min-h-[32rem] flex-col gap-4">
      <BusinessWorkspaceHero icon="ai" label="Trợ lý dành cho doanh nghiệp">
        <PageHeader
          title="Trợ lý AI"
          description="Tra cứu, giải thích, tóm tắt và so sánh tài liệu được cấp quyền của hiệp hội, kèm nguồn tham khảo. Hỗ trợ tiếng Việt và tiếng Anh."
        />
      </BusinessWorkspaceHero>
      <section
        aria-label="Chat với trợ lý hiệp hội"
        className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-border bg-surface shadow-card"
      >
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3 sm:px-6">
          <label className="flex min-w-0 flex-1 items-center gap-3" htmlFor="ai-association">
            <span className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary sm:flex">
              <Icon name="association" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="mb-1 block text-caption text-fg-muted">Đang hỏi về</span>
              <select
                id="ai-association"
                className="min-h-10 w-full max-w-sm rounded-lg border border-border bg-surface px-3 text-body font-medium text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
                value={tenant}
                onChange={(event) => select(event.target.value)}
              >
                {associations.map((item) => (
                  <option key={item.tenantId} value={item.tenantId}>
                    {item.name}
                  </option>
                ))}
              </select>
            </span>
          </label>
          <Button variant="outline" disabled={busy || !conversation} onClick={() => void reset()}>
            <Icon name="sparkles" className="h-4 w-4" /> Cuộc trò chuyện mới
          </Button>
        </div>
        <AssistantDocumentControl
          documents={documents.data ?? []}
          selected={selectedDocuments}
          loading={documents.loading}
          failed={!!documents.error}
          disabled={busy || scopeLocked}
          onRefresh={documents.reload}
          onApply={selectDocuments}
        />
        <div
          ref={log}
          role="log"
          aria-label="Nội dung cuộc trò chuyện"
          aria-live="polite"
          aria-relevant="additions text"
          className="min-h-0 flex-1 space-y-6 overflow-y-auto overscroll-contain bg-subtle/30 px-4 py-6 sm:px-6"
        >
          {!messages.length && !pending ? (
            <div className="biz-ai-welcome mx-auto flex h-full max-w-xl flex-col items-center justify-center gap-4 py-6 text-center">
              <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                <Icon name="ai" className="h-7 w-7" />
              </span>
              <div>
                <h2 className="text-title font-semibold text-fg">Bạn muốn tìm hiểu điều gì?</h2>
                <p className="mt-2 text-body text-fg-secondary">
                  Hỏi về quy định, quyền lợi hoặc chương trình trong tài liệu của {current.name}.
                </p>
              </div>
              <div className="flex flex-wrap justify-center gap-2">
                {(
                  [
                    [
                      'Tóm tắt tài liệu',
                      'Hãy tóm tắt những nội dung chính trong tài liệu của hiệp hội.',
                    ],
                    ['Giải thích tài liệu', 'Giải thích một phần trong tài liệu giúp tôi.'],
                    ['So sánh', 'Compare the policies described in the documents.'],
                  ] as const
                ).map(([label, question]) => (
                  <Button
                    key={label}
                    variant="outline"
                    disabled={!!accessMessage}
                    onClick={() => {
                      setDraft(question);
                      input.current?.focus();
                    }}
                  >
                    {label}
                  </Button>
                ))}
              </div>
              <p className="text-caption text-fg-muted">
                Có thể hỏi tiếp “chi tiết”, “bao nhiêu?” hoặc “đến khi nào?” về nội dung vừa trao
                đổi.
              </p>
            </div>
          ) : null}
          {messages.map((item, i) => (
            <article
              key={i}
              className={`flex gap-3 ${item.role === 'Bạn' ? 'justify-end' : 'justify-start'}`}
            >
              {item.role !== 'Bạn' ? (
                <span
                  aria-hidden="true"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"
                >
                  <Icon name="ai" className="h-4 w-4" />
                </span>
              ) : null}
              <div
                className={`min-w-0 max-w-[85%] sm:max-w-[78%] ${item.role === 'Bạn' ? 'text-right' : ''}`}
              >
                <p className="mb-1.5 text-caption font-medium text-fg-muted">{item.role}</p>
                <div
                  className={`rounded-2xl px-4 py-3 text-left ${item.role === 'Bạn' ? 'rounded-tr-sm bg-primary text-white' : 'rounded-tl-sm border border-border bg-surface text-fg shadow-sm'}`}
                >
                  {item.role === 'Bạn' ? (
                    <p className="whitespace-pre-wrap break-words text-body leading-relaxed">
                      {item.text}
                    </p>
                  ) : (
                    <>
                      <AssistantAnswerContent
                        text={item.text}
                        citations={item.citations}
                        coverage={item.readCoverage}
                      />
                    </>
                  )}
                </div>
              </div>
            </article>
          ))}
          {pending ? (
            <>
              <article className="ml-auto max-w-[85%] text-right sm:max-w-[78%]">
                <p className="mb-1.5 text-caption font-medium text-fg-muted">Bạn</p>
                <p className="inline-block whitespace-pre-wrap break-words rounded-2xl rounded-tr-sm bg-primary px-4 py-3 text-left text-body leading-relaxed text-white">
                  {pending}
                </p>
              </article>
              <div role="status" className="flex items-center gap-3 text-body text-fg-secondary">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <Icon name="ai" className="h-4 w-4 animate-pulse motion-reduce:animate-none" />
                </span>
                {progress?.stage === 'SEARCHING'
                  ? 'Đang tìm tài liệu…'
                  : progress?.stage === 'READING'
                    ? `Đang đọc tài liệu (${progress.completed}/${progress.total})…`
                    : progress?.stage === 'SYNTHESIZING'
                      ? 'Đang tổng hợp câu trả lời…'
                      : 'Đang trả lời'}
              </div>
            </>
          ) : null}
        </div>
        <div className="shrink-0 space-y-3 border-t border-border bg-surface px-4 py-3 sm:px-6 sm:py-4">
          {error ? (
            <Alert tone="warning">
              {error === 'AI_QUESTION_TOO_LONG'
                ? maximum
                  ? `Câu hỏi tối đa ${maximum} ký tự, vui lòng viết ngắn hơn.`
                  : 'Câu hỏi quá dài. Vui lòng viết ngắn hơn.'
                : error}
            </Alert>
          ) : null}
          {policy.error ? <Alert tone="warning">Chưa tải được thông báo của trợ lý.</Alert> : null}
          {accessMessage ? <Alert tone="warning">{accessMessage}</Alert> : null}
          {benefit?.limit !== null && benefit?.remaining !== null && benefit ? (
            <p className="text-caption text-fg-secondary">
              Còn {benefit.remaining}/{benefit.limit} lượt hỏi tháng này
            </p>
          ) : null}
          {maximum ? (
            <p
              className={`text-caption ${tooLong ? 'text-danger' : 'text-fg-muted'}`}
              aria-live="polite"
            >
              {draft.length}/{maximum} ký tự
              {tooLong ? ` · Câu hỏi tối đa ${maximum} ký tự, vui lòng viết ngắn hơn.` : ''}
            </p>
          ) : null}
          <form
            onSubmit={(event) => {
              event.preventDefault();
              void send();
            }}
            className="flex items-end gap-2 rounded-2xl border border-border bg-subtle/40 p-2 focus-within:ring-2 focus-within:ring-focus"
          >
            <label htmlFor="ai-message" className="sr-only">
              Câu hỏi
            </label>
            <textarea
              ref={input}
              id="ai-message"
              value={draft}
              disabled={busy || !!accessMessage}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => {
                if (
                  event.key === 'Enter' &&
                  !event.shiftKey &&
                  !event.nativeEvent.isComposing &&
                  event.nativeEvent.keyCode !== 229
                ) {
                  event.preventDefault();
                  void send();
                }
              }}
              placeholder="Nhập câu hỏi về hiệp hội…"
              className="max-h-36 min-h-12 w-full resize-none border-0 bg-transparent px-2 py-2 text-body text-fg placeholder:text-fg-muted focus:outline-none disabled:opacity-60"
              rows={2}
            />
            <Button
              type="submit"
              loading={busy}
              disabled={
                !!accessMessage || !documentScopeReady || tooLong || !maximum || !draft.trim()
              }
              aria-label="Gửi câu hỏi"
              className="!min-h-11 !rounded-xl !px-3"
            >
              {!busy ? <Icon name="arrowRight" className="h-5 w-5" /> : null}
              <span className="hidden sm:inline">Gửi</span>
            </Button>
          </form>
          <div className="flex flex-wrap justify-between gap-x-4 gap-y-1 text-caption text-fg-muted">
            <span>
              Chỉ trả lời từ tài liệu được cấp quyền; không tra cứu dữ liệu tài khoản thực tế. Đổi
              hiệp hội sẽ bắt đầu lại.
            </span>
            <span className="hidden sm:inline">Enter để gửi · Shift + Enter để xuống dòng</span>
          </div>
          {disclaimer ? <p className="text-caption text-fg-muted">{disclaimer}</p> : null}
        </div>
      </section>
    </div>
  );
}
