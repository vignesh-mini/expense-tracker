/**
 * The words for an unusual-spending finding (lesson 47), shared by the bell
 * alert and the Insights card so both say the same thing.
 */
import { getCategoryMeta, type CategoryMetaMap } from '@/features/categories/selectors';
import type { Strings } from '@/i18n';
import { formatCurrency } from '@/utils/format';
import type { Anomaly } from './anomalies';

export function anomalyTitle(anomaly: Anomaly, metaMap: CategoryMetaMap): string {
  return anomaly.kind === 'pace' ? getCategoryMeta(metaMap, anomaly.category).label : anomaly.transaction.title;
}

export function anomalyCaption(t: Strings, anomaly: Anomaly, metaMap: CategoryMetaMap): string {
  return anomaly.kind === 'pace'
    ? t.anomalies.paceCaption(formatCurrency(anomaly.spent), formatCurrency(anomaly.usual))
    : t.anomalies.bigCaption(
        getCategoryMeta(metaMap, anomaly.transaction.category).label,
        formatCurrency(anomaly.typical),
      );
}

/** One line for the bell and the system notification. */
export function anomalyLine(t: Strings, anomaly: Anomaly, metaMap: CategoryMetaMap): string {
  return anomaly.kind === 'pace'
    ? t.anomalies.alertPace(anomalyTitle(anomaly, metaMap), anomaly.percentAbove)
    : t.anomalies.alertBig(
        anomaly.transaction.title,
        formatCurrency(anomaly.transaction.amount),
        formatCurrency(anomaly.typical),
      );
}
