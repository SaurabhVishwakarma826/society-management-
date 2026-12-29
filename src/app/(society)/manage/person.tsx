import * as Linking from 'expo-linking';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Text } from 'react-native';

import { BlockButton } from '@/features/member/block-button';
import { otherSpelling, toPhone } from '@/features/officer/helpers';
import { guard, Missing, need, Note, useOffice } from '@/features/officer/parts';
import { openWhatsapp, shareText } from '@/features/officer/share';
import { api } from '@/lib/api';
import { day } from '@/lib/format';
import type { IssuedCode, Member, Role } from '@/lib/types';
import { useAction, useLoad } from '@/state/use-load';
import { Button, Card, Check, Choice, colors, Confirm, ErrorNote, Field, font, type IconName, Loaded, Pill, Row, Screen, Txt } from '@/ui';

export default guard((c) => c.admin, Person);

const ROLES: { value: Role; icon: IconName }[] = [
  { value: 'member', icon: 'account' }, { value: 'chairman', icon: 'account-tie' }, { value: 'co_chairman', icon: 'account-tie' },
  { value: 'secretary', icon: 'account-edit' }, { value: 'low_secretary', icon: 'calendar-account' }, { value: 'treasurer', icon: 'account-cash' },
];

function Person() {
  const { t, id: societyId } = useOffice();
  const { id, role } = useLocalSearchParams<{ id?: string; role?: string }>();
  const load = useLoad(id ? `person:${id}` : null, async () => (await api.listMembers(societyId)).find((m) => m.id === id) ?? 'gone' as const);
  if (!id) return <Screen title={t('person.addTitle')}><Form role={ROLES.find((r) => r.value === role)?.value} onSaved={(newId) => router.replace(`/manage/person?id=${newId}`)} /></Screen>;
  return (
    <Screen title={t('person.editTitle')} onRefresh={load.reload}>
      <Loaded load={load}>{(m) => (m === 'gone' ? <Note icon="account-off" testID="gone">{t('person.gone')}</Note> : <Details m={m} reload={load.reload} />)}</Loaded>
    </Screen>
  );
}

function Details({ m, reload }: { m: Member; reload: () => Promise<void> }) {
  const { t, refresh } = useOffice();
  const act = useAction();
  const [edit, setEdit] = useState(false);
  const [ask, setAsk] = useState<'approve' | 'unlink' | 'remove' | null>(null);
  const post = m.post_name || t(`common:role.${m.role}`);
  const waiting = m.joined && !m.powers_approved && m.role !== 'member';
  const go = (fn: () => Promise<unknown>, after: () => unknown = reload) => async () => { if (await act.run(fn)) { setAsk(null); await after(); } };
  const close = () => { setAsk(null); act.clear(); };
  const error = <ErrorNote error={act.error} />;
  if (edit) return <Form m={m} onSaved={async () => { if (m.is_me) await refresh(); await reload(); setEdit(false); }} onCancel={() => setEdit(false)} />;
  return (
    <>
      <Card testID="person">
        <Txt size="title" bold>{m.full_name}{m.is_me ? ` (${t('you')})` : ''}</Txt>
        <Txt>{t('flat', { flat: m.flat_label })}{m.phone ? ` · ${m.phone}` : ''}</Txt>
        <Row>
          <Pill icon="account-tie" title={post} />
          {m.joined ? <Pill tone="good" icon="check-circle" title={t('people.joined')} /> : m.no_app ? <Pill icon="cellphone-off" title={t('people.noApp')} /> : <Pill tone="warn" icon="clock-outline" title={t('people.notJoined')} />}
        </Row>
      </Card>
      {waiting && !m.is_me && (
        <Card tone="warn"><Txt>{t('person.waitPowers')}</Txt><Button testID="approve-powers" icon="shield-check" title={t('person.approve')} onPress={() => setAsk('approve')} /></Card>
      )}
      {!m.joined && (m.no_app ? <Note icon="cellphone-off">{t('person.noAppNote')}</Note> : <Invite m={m} />)}
      <Button testID="edit-person" kind="soft" icon="pencil" title={t('person.changeDetails')} onPress={() => setEdit(true)} />
      {!m.joined && <Button testID="add-another" kind="soft" icon="account-plus" title={t('people.add')} onPress={() => router.replace('/manage/person')} />}
      {m.joined && !m.is_me && <Button testID="unlink" kind="danger" icon="account-cancel" title={t('person.unlink')} onPress={() => setAsk('unlink')} />}
      <BlockButton person={m} onBlocked={reload} />
      {!m.is_me && <Button testID="remove" kind="danger" icon="account-remove" title={t('person.remove')} onPress={() => setAsk('remove')} />}
      <Confirm visible={ask === 'approve'} title={t('person.approveTitle', { name: m.full_name, role: post })} body={t('person.approveBody', { name: m.full_name })} yes={t('person.approveYes')} busy={act.busy} onYes={go(() => api.approvePowers(m.id))} onNo={close}>
        <Txt bold>{t(`person.can.${m.role}`)}</Txt>{error}
      </Confirm>
      <Confirm visible={ask === 'unlink'} danger title={t('person.unlinkTitle', { name: m.full_name })} body={t('person.unlinkBody')} yes={t('person.unlinkYes')} busy={act.busy} onYes={go(() => api.unlinkMember(m.id))} onNo={close}>{error}</Confirm>
      <Confirm visible={ask === 'remove'} danger title={t('person.removeTitle', { name: m.full_name })} body={t('person.removeBody')} yes={t('person.removeYes')} busy={act.busy} onYes={go(() => api.removeMember(m.id), () => router.back())} onNo={close}>{error}</Confirm>
    </>
  );
}

/** Makes a one-time code and hands a ready message to WhatsApp. The code is shown only now: the database keeps just a scrambled copy. */
function Invite({ m }: { m: Member }) {
  const { t, society, lang } = useOffice();
  const act = useAction();
  const [issued, setIssued] = useState<IssuedCode | null>(null);
  const [failed, setFailed] = useState(false);
  const messageFor = (c: IssuedCode) => t('person.message', { name: m.full_name, society: society.name, flat: m.flat_label, code: c.code, date: day(c.expires_at, lang), link: Linking.createURL('join', { queryParams: { code: c.code } }) });
  async function make() {
    let got: IssuedCode | null = null;
    setFailed(false);
    if (await act.run(async () => { got = await api.issueInvite(m.id); setIssued(got); }) && got && m.phone) setFailed(!(await openWhatsapp(m.phone, messageFor(got))));
  }
  if (!issued) {
    return (
      <Card testID="invite">
        <Button testID="make-code" icon={m.phone ? 'whatsapp' : 'key'} title={t(m.phone ? 'person.invite' : 'person.makeCode')} busy={act.busy} onPress={make} />
        <Txt size="small" muted>{t('person.inviteHint')}</Txt>
        <ErrorNote error={act.error} />
      </Card>
    );
  }
  const message = messageFor(issued);
  return (
    <Card tone="good" testID="code-card">
      <Txt bold>{t('person.codeTitle')}</Txt>
      <Text selectable testID="code" style={{ fontSize: font.big, lineHeight: font.big * 1.5, fontWeight: '700', letterSpacing: 4, textAlign: 'center', color: colors.text }}>{issued.code}</Text>
      <Txt>{t('person.codeNote', { date: day(issued.expires_at, lang), name: m.full_name })}</Txt>
      {m.phone && <Button testID="open-whatsapp" icon="whatsapp" title={t('person.again')} onPress={async () => setFailed(!(await openWhatsapp(m.phone!, message)))} />}
      <Button testID="share-code" icon="share-variant" kind={m.phone ? 'soft' : 'main'} title={t('person.share')} onPress={async () => setFailed(!(await shareText(message)))} />
      {failed && <Txt bold tone="bad">{t('person.shareFail')}</Txt>}
      <Txt bold>{t('person.messageTitle')}</Txt>
      <Text selectable testID="message" style={{ fontSize: font.body, lineHeight: font.body * 1.5, color: colors.text, backgroundColor: colors.card, padding: 12, borderRadius: 8 }}>{message}</Text>
      <Button testID="new-code" kind="soft" icon="refresh" title={t('person.newCode')} busy={act.busy} onPress={make} />
      <Txt size="small" muted>{t('person.inviteHint')}</Txt>
      <ErrorNote error={act.error} />
    </Card>
  );
}

function Form({ m, role: startRole = 'member', onSaved, onCancel }: { m?: Member; role?: Role; onSaved: (id: string) => unknown; onCancel?: () => void }) {
  const { t, id } = useOffice();
  const act = useAction();
  const [name, setName] = useState(m?.full_name ?? '');
  const [flat, setFlat] = useState(m?.flat_label ?? '');
  const [phone, setPhone] = useState(m?.phone ?? '');
  const [noApp, setNoApp] = useState(m?.no_app ?? false);
  const [role, setRole] = useState<Role>(m?.role ?? startRole);
  const [postName, setPostName] = useState(m?.post_name ?? '');
  const [picking, setPicking] = useState(false);
  const [tried, setTried] = useState(false);
  const [ask, setAsk] = useState(false);
  const cleanPhone = toPhone(phone);
  const others = useLoad(`homes:${id}`, () => api.listMembers(id));
  const spelling = otherSpelling(flat, (others.data ?? []).filter((x) => x.id !== m?.id));
  const missing = need(!name.trim() && t('person.name'), !flat.trim() && t('person.flat'), cleanPhone === undefined && t('person.phone'));
  const roleChanged = role !== (m?.role ?? 'member');
  async function save() {
    let id_ = m?.id ?? '';
    const a = { p_name: name.trim(), p_flat: flat.trim(), p_phone: cleanPhone ?? null, p_role: role, p_post_name: role === 'member' ? null : postName.trim() || null, p_no_app: noApp };
    const ok = await act.run(async () => { if (m) await api.updateMember({ p_member: m.id, ...a }); else id_ = (await api.addMember({ p_society: id, ...a })).member_id; });
    if (ok) { setAsk(false); await onSaved(id_); }
  }
  return (
    <>
      <Field testID="name" label={t('person.name')} value={name} onChangeText={setName} maxLength={80} autoComplete="off" />
      <Field testID="flat" label={t('person.flat')} hint={t('person.flatHint')} value={flat} onChangeText={setFlat} maxLength={20} autoCapitalize="characters" autoCorrect={false} />
      {spelling && <Card tone="warn" testID="spelling"><Txt>{t('person.spelling', { flat: spelling })}</Txt><Button testID="use-spelling" kind="soft" icon="check" title={t('person.useSpelling', { flat: spelling })} onPress={() => setFlat(spelling)} /></Card>}
      <Field testID="phone" label={`${t('person.phone')} (${t('common:optional')})`} hint={t('person.phoneHint')} value={phone} onChangeText={setPhone} keyboardType="phone-pad" maxLength={18} />
      {cleanPhone === undefined && (tried || phone.length >= 10) && <Txt bold tone="bad">{t('person.phoneBad')}</Txt>}
      {!m?.joined && <Check testID="no-app" title={t('person.noApp')} hint={t('person.noAppHint')} value={noApp} onChange={setNoApp} />}
      <Card testID="post">
        {picking ? (
          <Choice label={t('person.post')} value={role} onChange={(r) => { setRole(r); setPicking(false); }} options={ROLES.map((r) => ({ ...r, title: t(`common:role.${r.value}`), hint: t(`person.can.${r.value}`) }))} />
        ) : (
          <>
            <Txt bold>{t('person.post')}: {t(`common:role.${role}`)}</Txt><Txt size="small" muted>{t(`person.can.${role}`)}</Txt>
            <Button testID="change-post" kind="soft" icon="account-tie" title={t('person.changePost')} onPress={() => setPicking(true)} />
          </>
        )}
        <Txt size="small">{t('person.recordNote')}</Txt>
        {role !== 'member' && !picking && <Field testID="post-name" label={`${t('person.postName')} (${t('common:optional')})`} hint={t('person.postNameHint')} value={postName} onChangeText={setPostName} maxLength={40} />}
      </Card>
      {!ask && <ErrorNote error={act.error} />}
      {tried && <Missing list={missing} />}
      <Button testID="save-person" icon="check" title={t(m ? 'common:save' : 'people.add')} busy={act.busy} onPress={() => { setTried(true); if (!missing.length) { if (roleChanged) setAsk(true); else void save(); } }} />
      {onCancel && <Button testID="cancel-edit" kind="soft" title={t('common:goBack')} disabled={act.busy} onPress={onCancel} />}
      <Confirm visible={ask} title={t(role === 'member' ? 'person.roleDownTitle' : 'person.roleTitle', { name: name.trim(), role: postName.trim() || t(`common:role.${role}`) })}
        body={role === 'member' ? t('person.roleDownBody', { name: name.trim() }) : t('person.recordNote')} yes={t('person.roleYes')} busy={act.busy} onYes={save} onNo={() => { setAsk(false); act.clear(); }}>
        <Txt bold>{t(`person.can.${role}`)}</Txt><ErrorNote error={act.error} />
      </Confirm>
    </>
  );
}
