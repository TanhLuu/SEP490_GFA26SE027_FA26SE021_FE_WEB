import type { VotingResults } from '../model/contracts';
import { DECISION_RULE_LABELS } from '../model/labels';

const percent = (value: number) => value.toLocaleString('vi-VN', { maximumFractionDigits: 1 });

/** Aggregate tallies only. The contract carries no voter identity, so none can be shown. */
export function VotingResultsView({ results }: { results: VotingResults }) {
  const qualifying = new Set(
    results.recognized === false ? [] : (results.decision?.qualifyingOptionIds ?? []),
  );
  return (
    <div className="flex flex-col gap-4">
      {results.minimumTurnoutPercent != null ? (
        <p role="status" className="text-body font-medium text-fg">
          Cần ít nhất {results.requiredVotes} / {results.totalEligible} phiếu (
          {percent(results.minimumTurnoutPercent)}%).{' '}
          {results.quorumReached === false
            ? 'Chưa đủ tỷ lệ tham gia; kết quả không được công nhận.'
            : results.recognized
              ? 'Đã đủ tỷ lệ tham gia.'
              : 'Kết quả tạm thời; chờ đóng phiên.'}
        </p>
      ) : (
        <p className="text-caption text-fg-muted">
          Phiên cũ chưa áp dụng tỷ lệ tham gia tối thiểu.
        </p>
      )}
      <dl className="grid gap-3 sm:grid-cols-3">
        <div>
          <dt className="text-caption text-fg-muted">Đủ điều kiện</dt>
          <dd className="text-title text-fg">{results.totalEligible}</dd>
        </div>
        <div>
          <dt className="text-caption text-fg-muted">Đã bỏ phiếu</dt>
          <dd className="text-title text-fg">{results.totalVotesCast}</dd>
        </div>
        <div>
          <dt className="text-caption text-fg-muted">Tỷ lệ tham gia</dt>
          <dd className="text-title text-fg">{percent(results.turnoutPercentage)}%</dd>
        </div>
      </dl>
      <ul className="flex flex-col gap-3" aria-label="Số phiếu theo phương án">
        {results.options.map((option) => (
          <li key={option.votingOptionId} className="flex flex-col gap-1">
            <div className="flex justify-between gap-3 text-body">
              <span className="font-medium text-fg">
                {option.optionText}
                {qualifying.has(option.votingOptionId) ? (
                  <span className="ml-2 rounded-pill border border-success px-2 text-caption font-semibold">
                    Đạt
                  </span>
                ) : null}
              </span>
              <span className="shrink-0 text-fg-secondary">
                {option.count} phiếu · {percent(option.percentage)}%
              </span>
            </div>
            <div className="h-2 rounded-pill bg-subtle" aria-hidden="true">
              <div
                className="h-2 rounded-pill bg-primary"
                style={{ width: `${Math.min(Math.max(option.percentage, 0), 100)}%` }}
              />
            </div>
          </li>
        ))}
      </ul>
      {results.decision ? (
        <p className="text-body text-fg-secondary">
          Quy tắc: {DECISION_RULE_LABELS[results.decision.rule]}.{' '}
          {results.decision.isTie
            ? 'Kết quả hòa giữa các phương án nhiều phiếu nhất.'
            : qualifying.size === 0
              ? 'Chưa có phương án đạt.'
              : `${qualifying.size} phương án đạt.`}
        </p>
      ) : null}
    </div>
  );
}
