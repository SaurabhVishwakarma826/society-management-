import * as Linking from 'expo-linking';
import { useState } from 'react';

import { otherSpelling, sameFlat } from '@/features/officer/helpers';
import { guard, useOffice } from '@/features/officer/parts';
import { api } from '@/lib/api';
import { day } from '@/lib/format';
import type { BlockedPerson, JoinRequest } from '@/lib/types';
import { useAction, useLoad } from '@/state/use-load';
import { Button, Card, Confirm, ErrorNote, Loaded, Screen, Txt } from '@/ui';

export default guard((c) => c.admin, Requests);

function Requests() {
  const { t, id, lang } = useOffice();
  const load = useLoad(`requests:${id}`, async () => { const [requests, members, blocked] = await Promise.all([api.listJoinRequests(id), api.listMembers(id), api.listBlocked(id)]); return { requests, members, blocked }; });
  const act = useAction();
  const [ask, setAsk] = useState<{ r: JoinRequest; yes: boolean } | null>(null);
  // The words stay while a question fades out, so an approval never flashes "Reject" and a name never goes blank.
  const [open, setOpen] = useState(false);
  const [back, setBack] = useState<BlockedPerson | null>(null);
  const [backOpen, setBackOpen] = useState(false);
  async function decide() {
    if (!ask) return;
    const ok = await act.run(() => api.decideJoinRequest(ask.r.id, ask.yes));
    if (ok) { setOpen(false); await load.reload(); }
  }
  const words = ask && { name: ask.r.full_name, flat: ask.r.flat_label };
  return (
    <Screen title={t('requests.title')} onRefresh={load.reload}>
      <Loaded load={load}>
        {({ requests, members, blocked }) => (<>
        {!requests.length && <Card testID="no-requests"><Txt muted center>{t('requests.empty')}</Txt></Card>}
        {requests.map((r) => {
          const spelling = otherSpelling(r.flat_label, members);
          const there = members.filter((m) => sameFlat(m.flat_label, spelling ?? r.flat_label)).map((m) => m.full_name).join(', ');
          return (
            <Card key={r.id} testID={`request-${r.full_name}`}>
              <Txt size="title" bold>{r.full_name}</Txt>
              <Txt>{t('flat', { flat: r.flat_label })}{r.phone ? ` · ${r.phone}` : ''}</Txt>
              <Txt muted>{t('requests.asked', { date: day(r.created_at, lang) })}</Txt>
              {r.email && <Txt>{t('requests.email', { email: r.email })}</Txt>}
              {r.via_code ? (
                <>
                  <Txt>{t('requests.viaCode', { name: r.full_name })}</Txt>
                  {r.role && r.role !== 'member' && <Txt>{t('requests.postLater', { role: r.post_name || t(`common:role.${r.role}`) })}</Txt>}
                  <Card tone="warn"><Txt bold>{t('requests.checkFirst', { name: r.full_name })}</Txt></Card>
                </>
              ) : <Txt>{there ? t('requests.already', { names: there }) : t('requests.nobody')}</Txt>}
              {!r.via_code && spelling && <Txt bold tone="warn">{t('requests.spelling', { flat: spelling })}</Txt>}
              {r.phone && <Button testID={`call-${r.full_name}`} kind="soft" icon="phone" title={t('requests.call')} onPress={() => { Linking.openURL(`tel:${r.phone}`).catch(() => undefined); }} />}
              <Button testID={`approve-${r.full_name}`} icon="check" title={t('requests.approve')} onPress={() => { setAsk({ r, yes: true }); setOpen(true); }} />
              <Button testID={`reject-${r.full_name}`} kind="danger" icon="close-circle" title={t('requests.reject')} onPress={() => { setAsk({ r, yes: false }); setOpen(true); }} />
            </Card>
          );
        })}
        {!!blocked.length && <Txt size="title" bold>{t('requests.blocked')}</Txt>}
        {blocked.map((b) => (
          <Card key={b.id} testID={`blocked-${b.full_name}`}>
            <Txt bold>{b.full_name}</Txt>
            <Txt>{t('flat', { flat: b.flat_label })}</Txt>
            {b.by_name && <Txt muted>{t('requests.blockedBy', { name: b.by_name, date: day(b.created_at, lang) })}</Txt>}
            <Button testID={`unblock-${b.full_name}`} kind="soft" icon="account-check" title={t('requests.unblock')} onPress={() => { setBack(b); setBackOpen(true); }} />
          </Card>
        ))}
        </>)}
      </Loaded>
      <Confirm visible={backOpen} title={t('requests.unblockTitle', { name: back?.full_name ?? '' })} body={t('requests.unblockBody')} yes={t('requests.unblockYes')} busy={act.busy}
        onYes={async () => { if (back && await act.run(() => api.unblockMember(back.id))) { setBackOpen(false); await load.reload(); } }} onNo={() => { setBackOpen(false); act.clear(); }}>
        <ErrorNote error={act.error} />
      </Confirm>
      <Confirm visible={open} danger={!ask?.yes} title={words ? t(!ask.yes ? 'requests.rejectTitle' : ask.r.via_code ? 'requests.codeTitle' : 'requests.approveTitle', words) : ''} body={ask?.r.via_code ? t(ask.yes ? 'requests.codeBody' : 'requests.codeRejectBody', { name: ask.r.full_name }) : t(ask?.yes ? 'requests.approveBody' : 'requests.rejectBody')}
        yes={t(!ask?.yes ? 'requests.rejectYes' : ask.r.via_code ? 'requests.codeYes' : 'requests.approveYes')} busy={act.busy} onYes={decide} onNo={() => { setOpen(false); act.clear(); }}>
        <ErrorNote error={act.error} />
      </Confirm>
    </Screen>
  );
}
