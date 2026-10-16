import { useEffect, useRef, useState } from 'react';
import { apiRequest, apiStream } from '@/core/api';
import { Alert, Button, PageHeader, Panel } from '@/shared/ui';
import { useBusinessCommunity } from '@/features/community/model/scopeContext';

import { useResource } from '@/shared/hooks/useResource';
import { normalizeError } from '@/core/errors';
import type { AiPolicy, Citation } from '../model/knowledgeContracts';
interface ChatMessage {
  role: string;
  text: string;
  citations?: Citation[];
  disclaimer?: string;
}
interface Answer {
  status: string;
  content: string | null;
  duplicate: boolean;
  citations: Citation[];
  disclaimer: string;
}
export function BusinessAiAssistantPage() {
  const { companyId, current } = useBusinessCommunity();
  return (
    <Assistant
      key={`${companyId}:${current.tenantId}`}
      tenant={current.tenantId}
      company={companyId}
    />
  );
}
function Assistant({ tenant, company }: { tenant: string; company: string }) {
  const base = `/company-membership/api/companies/${encodeURIComponent(company)}/tenants/${encodeURIComponent(tenant)}/ai/conversations`;
  const policyPath = `/company-membership/api/companies/${encodeURIComponent(company)}/tenants/${encodeURIComponent(tenant)}/ai/policy`;
  const policy = useResource<AiPolicy>(policyPath);
  const [conversation, setConversation] = useState<string>();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  // Question being answered and the text received so far; the validated answer replaces it.
  const [pending, setPending] = useState<{ question: string; text: string } | null>(null);
  const [error, setError] = useState('');
  const attempt = useRef<{ text: string; id: string } | null>(null);
  const active = useRef(true);
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
    };
  }, []);
  async function send() {
    if (busy || !draft.trim()) return;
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
        });
        if (!active.current) return;
        id = created.conversationId;
        setConversation(id);
      }
      setPending({ question: text, text: '' });
      const answer = await apiStream<Answer>(`${base}/${encodeURIComponent(id)}/messages/stream`, {
        method: 'POST',
        body: { message: text, clientRequestId: requestId },
        authenticated: true,
        replayOnUnauthorized: false,
        onDelta: (piece) => {
          if (active.current) setPending((old) => (old ? { ...old, text: old.text + piece } : old));
        },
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
          citations: answer.citations,
          disclaimer: answer.disclaimer,
        },
      ]);
      setDraft('');
      attempt.current = null;
    } catch (error) {
      if (
        [
          'MEMBERSHIP_BENEFIT_LIMIT_REACHED',
          'MEMBERSHIP_BENEFIT_NOT_INCLUDED',
          'MEMBERSHIP_NOT_ACTIVE',
          'ACTIVE_COMPANY_REQUIRED',
        ].includes(normalizeError(error).code ?? '')
      )
        attempt.current = null;
      if (active.current)
        setError(
          normalizeError(error).code === 'MEMBERSHIP_BENEFIT_LIMIT_REACHED'
            ? 'Đã hết hạn mức câu hỏi AI. Xem gói hội viên hoặc liên hệ hiệp hội để gia hạn, nâng cấp.'
            : 'Chưa thể trả lời. Kiểm tra quyền AI, hạn mức của gói và dữ liệu hiệp hội rồi thử lại. Nội dung đã nhập được giữ nguyên.',
        );
    } finally {
      if (active.current) {
        setPending(null);
        setBusy(false);
      }
    }
  }
  async function reset() {
    setBusy(true);
    setError('');
    try {
      if (conversation)
        await apiRequest(`${base}/${encodeURIComponent(conversation)}/deactivate`, {
          method: 'POST',
          body: {},
          authenticated: true,
          replayOnUnauthorized: false,
        });
      if (!active.current) return;
      setConversation(undefined);
      setMessages([]);
      setDraft('');
      attempt.current = null;
    } catch {
      if (active.current) setError('Chưa kết thúc được cuộc trò chuyện. Vui lòng thử lại.');
    } finally {
      if (active.current) setBusy(false);
    }
  }
  return (
    <div className="space-y-6">
      <PageHeader
        title="Trợ lý AI"
        description="Tra cứu thông tin từ dữ liệu và tài liệu của hiệp hội."
        actions={
          <Button variant="secondary" disabled={busy || !conversation} onClick={() => void reset()}>
            Cuộc trò chuyện mới
          </Button>
        }
      />
      {policy.data ? <Alert>{policy.data.disclaimer}</Alert> : null}
      {policy.error ? (
        <Alert tone="warning">
          Chưa tải được thông báo của trợ lý.{' '}
          <Button variant="outline" onClick={policy.reload}>
            Tải lại
          </Button>
        </Alert>
      ) : null}
      {error ? <Alert tone="warning">{error}</Alert> : null}
      <Panel title="Trao đổi với trợ lý">
        <div role="log" aria-live="polite" className="space-y-4">
          {messages.length || pending ? (
            messages.map((item, i) => (
              <div key={i}>
                <strong>{item.role}</strong>
                <p className="whitespace-pre-wrap break-words">{item.text}</p>
                {item.citations?.map((citation, index) => (
                  <details
                    key={`${citation.externalDocumentId}:${index}`}
                    className="mt-2 rounded border border-border p-2"
                  >
                    <summary className="cursor-pointer">
                      [{index + 1}] {citation.title ?? 'Nguồn thông tin'}
                    </summary>
                    <p className="whitespace-pre-wrap break-words">{citation.excerpt}</p>
                  </details>
                ))}
                {item.disclaimer ? (
                  <p className="mt-2 text-caption text-fg-muted">{item.disclaimer}</p>
                ) : null}
              </div>
            ))
          ) : (
            <p>Nhập câu hỏi về hiệp hội hoặc doanh nghiệp hội viên.</p>
          )}
          {pending ? (
            <>
              <div>
                <strong>Bạn</strong>
                <p className="whitespace-pre-wrap break-words">{pending.question}</p>
              </div>
              <div aria-busy="true">
                <strong>Trợ lý AI</strong>
                <p className="whitespace-pre-wrap break-words text-fg-muted">
                  {pending.text || 'Đang soạn câu trả lời…'}
                </p>
              </div>
            </>
          ) : null}
        </div>
        <form
          className="mt-4 space-y-3"
          onSubmit={(event) => {
            event.preventDefault();
            void send();
          }}
        >
          <label htmlFor="ai-message">Câu hỏi</label>
          <textarea
            id="ai-message"
            value={draft}
            maxLength={8000}
            disabled={busy}
            onChange={(event) => setDraft(event.target.value)}
            className="w-full rounded-md border border-border bg-surface p-3"
            rows={4}
          />
          <Button type="submit" loading={busy} disabled={!draft.trim()}>
            Gửi câu hỏi
          </Button>
        </form>
      </Panel>
    </div>
  );
}
