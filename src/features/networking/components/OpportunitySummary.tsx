import { When } from '@/features/community/components/CommunityUi';
import { DetailList, Panel } from '@/shared/ui';
import type { TradeOpportunityView } from '../model/contracts';
import {
  OPPORTUNITY_VISIBILITY_LABELS,
  REQUIREMENT_TYPE_LABELS,
  SOURCE_TYPE_LABELS,
} from '../model/b2bModel';

/** Read-only opportunity details shared by the owner and association views. */
export function OpportunitySummary({ opportunity }: { opportunity: TradeOpportunityView }) {
  return (
    <Panel>
      <DetailList
        items={[
          {
            label: 'Nguồn',
            value: SOURCE_TYPE_LABELS[opportunity.sourceType] ?? opportunity.sourceType,
          },
          { label: 'Đối tác bên ngoài', value: opportunity.externalPartyName },
          {
            label: 'Đối tượng',
            value: OPPORTUNITY_VISIBILITY_LABELS[opportunity.visibility] ?? opportunity.visibility,
          },
          { label: 'Hạn', value: <When value={opportunity.validUntil} /> },
          {
            label: 'Mô tả',
            wide: true,
            value: <p className="whitespace-pre-line">{opportunity.description}</p>,
          },
          {
            label: 'Tiêu chí',
            wide: true,
            value:
              opportunity.requirements.length > 0 ? (
                <ul className="flex flex-col gap-1">
                  {opportunity.requirements.map((item) => (
                    <li key={item.requirementId}>
                      <strong>
                        {REQUIREMENT_TYPE_LABELS[item.requirementType] ?? item.requirementType}
                      </strong>
                      {item.isMandatory ? ' (bắt buộc)' : ' (ưu tiên)'}: {item.requirementText}
                    </li>
                  ))}
                </ul>
              ) : null,
          },
        ]}
      />
    </Panel>
  );
}
