import { useRef, useState } from 'react';
import * as Crypto from 'expo-crypto';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useSession } from '../../lib/session';
import { useToast } from '../../lib/toast';
import { saveRecordThroughOutbox } from '../../lib/outbox';
import { invalidateRecordLists, qk } from '../../lib/apiHooks';
import { friendlyError } from '../../lib/errorMap';
import type { RADocType, RiskAssessment } from '../../types/riskAssessment';

/** Shared online/offline draft creation for project detail and Home entry points. */
export function useCreateRiskAssessment() {
  const { state } = useSession();
  const toast = useToast();
  const { t } = useTranslation();
  const qc = useQueryClient();
  const lock = useRef(false);
  const [creating, setCreating] = useState(false);
  const create = async (projectId: string, docType: RADocType) => {
    if (lock.current || state.status !== 'signedIn') return null;
    lock.current = true;
    setCreating(true);
    try {
      const id = Crypto.randomUUID();
      const now = new Date().toISOString();
      const optimistic: RiskAssessment = { id, projectId, userId: state.session.user.id, docType,
        header: {}, entries: [], signatories: {}, status: 'draft', pdfUrl: null, createdAt: now, updatedAt: now };
      const result = await saveRecordThroughOutbox({ entity: 'risk_assessment', mode: 'create', recordId: id,
        payload: { projectId, docType, id }, displayTitle: t(docType === 'ppe_determination' ? 'risk.ppeTitle' : 'risk.title'),
        projectId, detailKey: qk.riskAssessment.byId(id), optimistic });
      if (result.queued) toast.success(t('components.savedOffline'));
      void invalidateRecordLists(qc);
      return id;
    } catch (error) {
      toast.error(friendlyError(error, t('risk.createFailed')));
      return null;
    } finally {
      lock.current = false;
      setCreating(false);
    }
  };
  return { create, creating };
}
