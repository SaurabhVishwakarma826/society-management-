import { randomUUID } from 'expo-crypto';

import { supabase } from './supabase';
import type * as T from './types';

const CODES: T.ErrorCode[] = [
  'NOT_ALLOWED', 'BAD_CODE', 'TOO_MANY_TRIES', 'ALREADY_JOINED', 'LAST_ADMIN', 'OWN_PAYMENT', 'OWN_EXPENSE',
  'NOT_FOUND', 'BAD_INPUT', 'ALREADY_DONE', 'DUPLICATE_FLAT', 'TOO_FEW_MEMBERS', 'HAS_PAYMENT',
];
export class ApiError extends Error {
  constructor(public code: T.ErrorCode, detail?: string) { super(detail ?? code); }
}
export function toApiError(e: unknown): ApiError {
  if (e instanceof ApiError) return e;
  const message = String((e as { message?: string })?.message ?? e);
  const code = CODES.find((c) => message.includes(c));
  if (code) return new ApiError(code, message);
  if (/fetch|network|timeout/i.test(message)) return new ApiError('OFFLINE', message);
  return new ApiError('UNKNOWN', message);
}
async function rpc<R>(name: string, args: Record<string, unknown> = {}): Promise<R> {
  const { data, error } = await supabase.rpc(name, args);
  if (error) throw toApiError(error);
  return data as R;
}

// Every function returns jsonb: an object, an array, or null.
export const api = {
  // me
  myMemberships: () => rpc<T.Membership[]>('my_memberships'),
  myLang: () => rpc<T.Lang | null>('my_lang'),
  setLang: (p_lang: T.Lang) => rpc<null>('set_lang', { p_lang }),
  setShowPhone: (p_member: string, p_show: boolean) => rpc<null>('set_show_phone', { p_member, p_show }),
  deleteMyAccount: () => rpc<null>('delete_my_account'),

  // society and joining
  createSociety: (a: { p_name: string; p_address: string | null; p_city: string | null; p_my_name: string; p_flat: string; p_phone: string | null }) =>
    rpc<{ society_id: string; member_id: string; join_id: string }>('create_society', a),
  updateSociety: (a: { p_society: string; p_name: string; p_address: string | null; p_city: string | null; p_upi_id: string | null; p_show_unpaid_names: boolean; p_second_person_limit_paise: number }) =>
    rpc<null>('update_society', a),
  previewInvite: (p_code: string) => rpc<T.InvitePreview>('preview_invite', { p_code }),
  claimInvite: (p_code: string) => rpc<T.ClaimResult>('claim_invite', { p_code }),
  myWaiting: () => rpc<T.WaitingRequest[]>('my_waiting'),
  requestJoin: (a: { p_join_id: string; p_name: string; p_flat: string; p_phone: string | null }) => rpc<null>('request_join', a),
  listJoinRequests: (p_society: string) => rpc<T.JoinRequest[]>('list_join_requests', { p_society }),
  decideJoinRequest: (p_request: string, p_approve: boolean) => rpc<null>('decide_join_request', { p_request, p_approve }),

  // members
  listMembers: (p_society: string) => rpc<T.Member[]>('list_members', { p_society }),
  addMember: (a: { p_society: string; p_name: string; p_flat: string; p_phone: string | null; p_role: T.Role; p_post_name: string | null; p_no_app: boolean }) =>
    rpc<{ member_id: string }>('add_member', a),
  updateMember: (a: { p_member: string; p_name: string; p_flat: string; p_phone: string | null; p_role: T.Role; p_post_name: string | null; p_no_app: boolean }) =>
    rpc<null>('update_member', a),
  issueInvite: (p_member: string) => rpc<T.IssuedCode>('issue_invite', { p_member }),
  approvePowers: (p_member: string) => rpc<null>('approve_powers', { p_member }),
  unlinkMember: (p_member: string) => rpc<null>('unlink_member', { p_member }),
  blockMember: (p_member: string) => rpc<null>('block_member', { p_member }),
  listBlocked: (p_society: string) => rpc<T.BlockedPerson[]>('list_blocked', { p_society }),
  unblockMember: (p_block: string) => rpc<null>('unblock_member', { p_block }),
  removeMember: (p_member: string) => rpc<null>('remove_member', { p_member }),

  // events
  listEvents: (p_society: string) => rpc<T.SocietyEvent[]>('list_events', { p_society }),
  createEvent: (a: {
    p_society: string; p_title: string; p_details: string | null; p_place: string | null; p_starts_at: string; p_visibility: 'society' | 'open';
    /** null = no contribution */
    p_amount_paise: number | null; p_due_on: string | null; p_leftover_note: string | null; p_excluded_flats: string[];
  }) => rpc<{ event_id: string }>('create_event', a),
  updateEvent: (a: { p_event: string; p_title: string; p_details: string | null; p_place: string | null; p_starts_at: string }) => rpc<null>('update_event', a),
  cancelEvent: (p_event: string) => rpc<null>('cancel_event', { p_event }),
  listPublicEvents: () => rpc<T.PublicEvent[]>('list_public_events'),
  joinPublicEvent: (p_event: string, p_name: string, p_people: number) => rpc<null>('join_public_event', { p_event, p_name, p_people }),
  leavePublicEvent: (p_event: string) => rpc<null>('leave_public_event', { p_event }),
  listGuests: (p_event: string) => rpc<T.EventGuest[]>('list_guests', { p_event }),

  // collections (event contributions and maintenance)
  createDues: (a: { p_society: string; p_title: string; p_amount_paise: number; p_due_on: string | null; p_excluded_flats: string[] }) =>
    rpc<{ collection_id: string }>('create_dues', a),
  listCollections: (p_society: string) => rpc<T.CollectionTotals[]>('list_collections', { p_society }),
  listCharges: (p_collection: string) => rpc<T.Charge[]>('list_charges', { p_collection }),
  setIncluded: (p_charge: string, p_included: boolean) => rpc<null>('set_included', { p_charge, p_included }),
  changeAmount: (p_collection: string, p_amount_paise: number) => rpc<null>('change_amount', { p_collection, p_amount_paise }),
  cancelCollection: (p_collection: string) => rpc<null>('cancel_collection', { p_collection }),

  // money
  myDues: (p_society: string) => rpc<T.MyDue[]>('my_dues', { p_society }),
  reportPayment: (p_charge: string, p_method: T.Method, p_reference: string | null) => rpc<null>('report_payment', { p_charge, p_method, p_reference }),
  confirmPayment: (a: { p_charge: string; p_method: T.Method; p_reference: string | null; p_request_id: string }) => rpc<{ entry_no: number }>('confirm_payment', a),
  rejectPayment: (p_charge: string) => rpc<null>('reject_payment', { p_charge }),
  disputePayment: (p_ledger: string) => rpc<null>('dispute_payment', { p_ledger }),
  moneySummary: (p_society: string, p_event: string | null = null) => rpc<T.MoneySummary>('money_summary', { p_society, p_event }),
  /** Income from charges arrives as one group row per collection when names are hidden from the caller. */
  listMoney: (p_society: string, p_event: string | null = null) => rpc<T.MoneyRow[]>('list_money', { p_society, p_event }),
  addExpense: (a: { p_society: string; p_event: string | null; p_amount_paise: number; p_category: string; p_note: string | null; p_method: T.Method; p_happened_on: string; p_photo_path: string | null; p_request_id: string }) =>
    rpc<{ waiting: boolean }>('add_expense', a),
  addIncome: (a: { p_society: string; p_event: string | null; p_amount_paise: number; p_category: string; p_note: string | null; p_method: T.Method; p_happened_on: string; p_request_id: string }) =>
    rpc<{ entry_no: number }>('add_income', a),
  listExpenseRequests: (p_society: string) => rpc<T.ExpenseRequest[]>('list_expense_requests', { p_society }),
  decideExpense: (p_expense: string, p_approve: boolean) => rpc<null>('decide_expense', { p_expense, p_approve }),
  reverseEntry: (p_ledger: string, p_reason: string) => rpc<null>('reverse_entry', { p_ledger, p_reason }),
  saveMonthCheck: (a: { p_society: string; p_month: string; p_bank_paise: number; p_cash_paise: number; p_photo_path: string | null }) =>
    rpc<T.MonthCheck>('save_month_check', a),
  listMonthChecks: (p_society: string) => rpc<T.MonthCheck[]>('list_month_checks', { p_society }),

  // notices and notifications
  listNotices: (p_society: string) => rpc<T.Notice[]>('list_notices', { p_society }),
  postNotice: (p_society: string, p_title: string, p_body: string) => rpc<null>('post_notice', { p_society, p_title, p_body }),
  listNotifications: (p_society: string) => rpc<T.AppNotification[]>('list_notifications', { p_society }),
  markNotificationsRead: (p_society: string) => rpc<null>('mark_notifications_read', { p_society }),

  // photos
  async uploadProof(societyId: string, bytes: ArrayBuffer): Promise<string> {
    // The database accepts only names ending in .jpg. The photo itself is WebP, and phones go by the content type.
    const path = `${societyId}/${randomUUID()}.jpg`;
    const { error } = await supabase.storage.from('proofs').upload(path, bytes, { contentType: 'image/webp' });
    if (error) throw toApiError(error);
    return path;
  },
  async proofUrl(path: string): Promise<string> {
    const { data, error } = await supabase.storage.from('proofs').createSignedUrl(path, 3600);
    if (error) throw toApiError(error);
    return data.signedUrl;
  },
};
