import { useCallback, useEffect, useRef, useState } from 'react';
import { AppError } from '@/core/errors';
import { tabSessionStore } from '@/core/storage';
import { insightsApi } from '../api/insightsApi';
import type { EngagementNarrativeJob } from './contracts';
import { insightsErrorMessage } from './insightsModel';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface SavedRequest {
  clientRequestId: string;
  sourceVersion: string;
  jobId: string | null;
}

function readRequest(key: string, sourceVersion: string): SavedRequest | null {
  try {
    const value: unknown = JSON.parse(tabSessionStore.get(key) ?? 'null');
    if (!value || typeof value !== 'object') return null;
    const request = value as Record<string, unknown>;
    if (request.sourceVersion !== sourceVersion) return null;
    if (typeof request.clientRequestId !== 'string' || !UUID.test(request.clientRequestId))
      return null;
    if (request.jobId !== null && (typeof request.jobId !== 'string' || !UUID.test(request.jobId)))
      return null;
    return { clientRequestId: request.clientRequestId, jobId: request.jobId, sourceVersion };
  } catch {
    return null;
  }
}

/** Persist IDs only. Remounts read the same job; lost POST responses retain the idempotency key. */
export function useEngagementNarrative(
  accountId: string,
  tenantId: string,
  companyId: string,
  sourceVersion: string,
) {
  const storageKey = `bizconnect.engagement-narrative.${accountId}.${tenantId}.${companyId}`;
  const [request, setRequest] = useState(() => readRequest(storageKey, sourceVersion));
  const requestRef = useRef(request);
  const [job, setJob] = useState<EngagementNarrativeJob | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pollVersion, setPollVersion] = useState(0);
  const inFlight = useRef(false);
  const submission = useRef<AbortController | null>(null);

  const remember = useCallback(
    (next: SavedRequest) => {
      requestRef.current = next;
      tabSessionStore.set(storageKey, JSON.stringify(next));
      setRequest(next);
    },
    [storageKey],
  );

  const accept = useCallback(
    (next: EngagementNarrativeJob) => {
      if (
        !next ||
        next.tenantId !== tenantId ||
        next.companyId !== companyId ||
        typeof next.jobId !== 'string' ||
        !UUID.test(next.jobId) ||
        !['QUEUED', 'RUNNING', 'SUCCEEDED', 'FAILED'].includes(next.status) ||
        (requestRef.current?.jobId && requestRef.current.jobId !== next.jobId) ||
        (next.status === 'SUCCEEDED' &&
          (!next.result ||
            next.result.source === 'RULES' ||
            !next.result.assessment ||
            !next.result.facts ||
            next.result.facts.tenantId !== tenantId ||
            next.result.facts.companyId !== companyId ||
            typeof next.result.rationaleText !== 'string' ||
            !next.result.rationaleText.trim()))
      )
        throw new AppError({ category: 'server', code: 'AI_NARRATIVE_INVALID_RESPONSE' });
      setJob(next);
      setError(
        next.status === 'FAILED'
          ? insightsErrorMessage(
              new AppError({ category: 'server', code: next.errorCode ?? 'AI_NARRATIVE_FAILED' }),
            )
          : null,
      );
      if (next.status === 'FAILED') tabSessionStore.remove(storageKey);
    },
    [tenantId, companyId, storageKey],
  );

  useEffect(() => () => submission.current?.abort(), []);

  const jobId = request?.jobId;
  const terminal = job?.status === 'SUCCEEDED' || job?.status === 'FAILED';
  useEffect(() => {
    if (!jobId || terminal) return;
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    async function poll() {
      try {
        const next = await insightsApi.narrativeJob(tenantId, jobId as string, controller.signal);
        if (controller.signal.aborted) return;
        accept(next);
        if (next.status === 'QUEUED' || next.status === 'RUNNING') {
          const delay = Number.isFinite(next.retryAfterSeconds)
            ? Math.min(30, Math.max(1, next.retryAfterSeconds)) * 1000
            : 1000;
          timer = setTimeout(() => void poll(), delay);
        }
      } catch (cause) {
        if (!controller.signal.aborted) setError(insightsErrorMessage(cause));
      }
    }
    void poll();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [accept, jobId, pollVersion, tenantId, terminal]);

  async function explain() {
    if (inFlight.current) return;
    // Checking a known job must never create another provider execution.
    if (requestRef.current?.jobId && job?.status !== 'FAILED' && job?.status !== 'SUCCEEDED') {
      setError(null);
      setPollVersion((version) => version + 1);
      return;
    }
    inFlight.current = true;
    const controller = new AbortController();
    submission.current = controller;
    setSubmitting(true);
    setError(null);
    const next =
      job?.status === 'FAILED' || job?.status === 'SUCCEEDED' || !requestRef.current
        ? { clientRequestId: crypto.randomUUID(), jobId: null, sourceVersion }
        : requestRef.current;
    remember(next);
    setJob(null);
    try {
      const value = await insightsApi.queueNarrative(
        tenantId,
        companyId,
        next.clientRequestId,
        controller.signal,
      );
      if (controller.signal.aborted) return;
      accept(value);
      remember({ ...next, jobId: value.jobId });
      if (value.status === 'FAILED') tabSessionStore.remove(storageKey);
    } catch (cause) {
      if (!controller.signal.aborted) setError(insightsErrorMessage(cause));
    } finally {
      inFlight.current = false;
      if (!controller.signal.aborted) setSubmitting(false);
    }
  }

  const pending = submitting || Boolean(jobId && !terminal);
  return {
    explain,
    pending,
    submitting,
    error,
    checking: Boolean(jobId && !terminal && error),
    failed: job?.status === 'FAILED',
    result: job?.status === 'SUCCEEDED' ? job.result : null,
  };
}
