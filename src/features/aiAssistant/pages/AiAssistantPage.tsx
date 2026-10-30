import { useEffect, useRef, useState } from 'react';
import { apiRequest, apiStream } from '@/core/api';
import { Alert, Button, Icon, PageHeader } from '@/shared/ui';
import { AiMarkdown } from '@/shared/ui/AiMarkdown';
import {
  useBusinessCommunity,
  type BusinessCommunity,
} from '@/features/community/model/scopeContext';

import { useResource } from '@/shared/hooks/useResource';
import { normalizeError } from '@/core/errors';
import type { AiPolicy } from '../model/knowledgeContracts';
import { BusinessWorkspaceHero } from '@/shared/ui/BusinessWorkspaceHero';
interface ChatMessage {
  role: string;
  text: string;
  disclaimer?: string;
}
interface Answer {
  status: string;
  content: string | null;
  duplicate: boolean;
  disclaimer: string;
}
interface Benefits {
  maxQuestionChars: number;
  allowances: { fieldName: string; limit: number | null; remaining: number | null }[];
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
  const base = `/company-membership/api/companies/${encodeURIComponent(company)}/tenants/${encodeURIComponent(tenant)}/ai/conversations`;
  const policyPath = `/company-membership/api/companies/${encodeURIComponent(company)}/tenants/${encodeURIComponent(tenant)}/ai/policy`;
  const policy = useResource<AiPolicy>(policyPath);
  const benefits = useResource<Benefits>(
    current.membershipStatus === 'ACTIVE'
      ? `/company-membership/api/companies/${encodeURIComponent(company)}/tenants/${encodeURIComponent(tenant)}/membership-allowances`
      : null,
  );
  const [restriction, setRestriction] = useState('');
  const benefit = benefits.data?.allowances?.find((item) => item.fieldName === 'aiQuestionsPerMonth');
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
    if (busy || request.current || accessMessage || tooLong || !maximum || !draft.trim()) return;
    const controller = new AbortController();
    request.current = controller;
    const text = draft.trim();
    if (attempt.current?.text !== text) attempt.current = { text, id: crypto.randomUUID() };
    const requestId = attempt.current.id;
    setBusy(true);
    setError('');
    try {
      let id = conversation;
      if (!id) {
        const created = await apiRequest<{ conversationId: string }>(base, {
          method: 'POST',
          body: {},
          authenticated: true,
          replayOnUnauthorized: false,
          signal: controller.signal,
        });
        if (!active.current) return;
        id = created.conversationId;
        setConversation(id);
      }
      setPending(text);
      const answer = await apiStream<Answer>(`${base}/${encodeURIComponent(id)}/messages/stream`, {
        method: 'POST',
        body: { message: text, clientRequestId: requestId },
        authenticated: true,
        replayOnUnauthorized: false,
        signal: controller.signal,
        // A provider delta is not an approved answer, including during a rolling backend update.
        onDelta: () => {},
      });
      if (!active.current) return;
      if (answer.status === 'FAILED' || answer.status === 'CANCELLED') {
        attempt.current = null;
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
        },
      ]);
      setDraft('');
      attempt.current = null;
    } catch (error) {
      if (controller.signal.aborted || !active.current) return;
      const denial = denialMessages[normalizeError(error).code ?? ''];
      if (denial) {
        attempt.current = null;
        setRestriction(denial);
        benefits.reload();
      }
      const code = normalizeError(error).code;
      if (code === 'AI_QUESTION_TOO_LONG') {
        attempt.current = null;
        benefits.reload();
        setError('AI_QUESTION_TOO_LONG');
      } else if (code === 'AI_BUSY' || code === 'AI_RATE_LIMITED') {
        attempt.current = null;
        setError(
          code === 'AI_BUSY'
            ? 'Hệ thống AI đang bận, vui lòng thử lại sau.'
            : 'Thao tác quá nhanh, vui lòng thử lại sau ít phút.',
        );
      } else if (code === 'AI_OUTPUT_TRUNCATED') {
        attempt.current = null;
        setError(
          'AI chưa trả lời trọn vẹn trong giới hạn hiện tại. Hãy chia câu hỏi thành từng ý hoặc yêu cầu tóm tắt ngắn hơn. Nội dung bạn nhập vẫn được giữ.',
        );
      } else if (
        code === 'AI_ASSISTANT_INVALID_RESPONSE' ||
        code === 'ASSISTANT_INVALID_RESPONSE'
      ) {
        attempt.current = null;
        setError('AI chưa tạo được câu trả lời tiếng Việt phù hợp. Bạn có thể gửi lại câu hỏi.');
      } else if (!denial) {
        setError('Chưa thể trả lời. Vui lòng thử lại. Nội dung đã nhập được giữ nguyên.');
      }
    } finally {
      if (request.current === controller) request.current = null;
      if (active.current) {
        setPending(null);
        setBusy(false);
        benefits.reload();
      }
    }
  }
  async function reset() {
    if (request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    setError('');
    try {
      if (conversation)
        await apiRequest(`${base}/${encodeURIComponent(conversation)}/deactivate`, {
          method: 'POST',
          body: {},
          authenticated: true,
          replayOnUnauthorized: false,
          signal: controller.signal,
        });
      if (!active.current) return;
      setConversation(undefined);
      setMessages([]);
      setDraft('');
      attempt.current = null;
    } catch {
      if (active.current && !controller.signal.aborted)
        setError('Chưa kết thúc được cuộc trò chuyện. Vui lòng thử lại.');
    } finally {
      if (request.current === controller) request.current = null;
      if (active.current) setBusy(false);
    }
  }
  const disclaimer =
    [...messages].reverse().find((item) => item.disclaimer)?.disclaimer ?? policy.data?.disclaimer;
  return (
    <div className="biz-trade-page biz-trade-ai flex h-[calc(100dvh-6rem)] min-h-[32rem] flex-col gap-4">
      <BusinessWorkspaceHero icon="ai" label="Trợ lý dành cho doanh nghiệp">
        <PageHeader
          title="Trợ lý AI"
          description="Giải đáp từ tài liệu của hiệp hội đang chọn; kiểm tra gói và thời hạn hội viên của bạn."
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
                    ['Gói đang dùng', 'Tôi đang sử dụng gói hội viên nào?'],
                    ['Thời hạn hội viên', 'Tư cách hội viên của tôi có thời hạn đến khi nào?'],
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
                    <AiMarkdown>{item.text}</AiMarkdown>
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
                Đang trả lời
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
          {policy.error ? (
            <Alert tone="warning">
              Chưa tải được thông báo của trợ lý.{' '}
              <Button variant="outline" onClick={policy.reload}>
                Tải lại
              </Button>
            </Alert>
          ) : null}
          {accessMessage ? (
            <Alert tone="warning">
              {accessMessage}
              {current.membershipStatus === 'ACTIVE' && !benefits.loading ? (
                <Button
                  variant="outline"
                  onClick={() => {
                    setRestriction('');
                    benefits.reload();
                  }}
                >
                  Kiểm tra lại quyền AI
                </Button>
              ) : null}
            </Alert>
          ) : null}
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
              disabled={!!accessMessage || tooLong || !maximum || !draft.trim()}
              aria-label="Gửi câu hỏi"
              className="!min-h-11 !rounded-xl !px-3"
            >
              {!busy ? <Icon name="arrowRight" className="h-5 w-5" /> : null}
              <span className="hidden sm:inline">Gửi</span>
            </Button>
          </form>
          <div className="flex flex-wrap justify-between gap-x-4 gap-y-1 text-caption text-fg-muted">
            <span>
              Chỉ dùng tài liệu của hiệp hội đang chọn và dữ liệu hội viên được cấp quyền. Đổi hiệp
              hội sẽ bắt đầu lại.
            </span>
            <span className="hidden sm:inline">Enter để gửi · Shift + Enter để xuống dòng</span>
          </div>
          {disclaimer ? <p className="text-caption text-fg-muted">{disclaimer}</p> : null}
        </div>
      </section>
    </div>
  );
}
