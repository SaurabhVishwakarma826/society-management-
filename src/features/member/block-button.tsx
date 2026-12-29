import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { api } from '@/lib/api';
import type { Member } from '@/lib/types';
import { useSociety } from '@/state/session';
import { useAction } from '@/state/use-load';
import { Button, Confirm, ErrorNote } from '@/ui';

/** For the committee: closes the society for a person who should not be in it. Shows nothing where the database would refuse. */
export function BlockButton({ person: m, onBlocked }: { person: Member; onBlocked: () => unknown }) {
  const { t } = useTranslation('member');
  const { can } = useSociety();
  const act = useAction();
  const [ask, setAsk] = useState(false);
  const hasPost = m.role !== 'member' && m.powers_approved;
  if (!can.officer || !m.joined || m.is_me || (hasPost && !can.admin)) return null;
  return (
    <>
      <Button testID={`block-${m.id}`} kind="danger" icon="account-cancel" title={t('members.block')} onPress={() => setAsk(true)} />
      <Confirm visible={ask} danger title={t('members.blockTitle', { name: m.full_name })} body={t('members.blockBody')} yes={t('members.blockYes')} busy={act.busy}
        onYes={async () => { if (await act.run(() => api.blockMember(m.id))) { setAsk(false); await onBlocked(); } }} onNo={() => { setAsk(false); act.clear(); }}>
        <ErrorNote error={act.error} />
      </Confirm>
    </>
  );
}
