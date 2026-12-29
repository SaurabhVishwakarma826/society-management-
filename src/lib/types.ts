export type Lang = 'mr' | 'hi' | 'en';
export type Role = 'chairman' | 'co_chairman' | 'secretary' | 'low_secretary' | 'treasurer' | 'member';
export type Method = 'cash' | 'upi' | 'bank' | 'cheque';
export type ChargeState = 'due' | 'waiting' | 'paid';

export interface Society {
  id: string; join_id: string; name: string; address: string | null; city: string | null;
  show_unpaid_names: boolean; second_person_limit_paise: number; upi_id: string | null;
}
/** One of my own seats, from my_memberships(). */
export interface Membership {
  member_id: string; society: Society; flat_id: string; flat_label: string;
  full_name: string; role: Role; post_name: string | null; powers_approved: boolean; show_phone: boolean;
}
/** From list_members(). phone is null when the caller may not see it. */
export interface Member {
  id: string; full_name: string; flat_id: string; flat_label: string; role: Role; post_name: string | null;
  no_app: boolean; joined: boolean; powers_approved: boolean; phone: string | null; is_me: boolean;
}
export interface InvitePreview { ok: boolean; error?: ErrorCode; society_name?: string; full_name?: string; flat_label?: string }
export interface ClaimResult { ok: boolean; error?: ErrorCode; waiting?: boolean }
/** My own request made with a code, from my_waiting(). */
export interface WaitingRequest { id: string; society_name: string; full_name: string; flat_label: string; status: 'waiting' | 'rejected' }
export interface IssuedCode { code: string; expires_at: string }
/** via_code: the person used a personal code, so name, flat, phone and post are the ones the committee listed. */
export interface JoinRequest {
  id: string; full_name: string; flat_label: string; phone: string | null; created_at: string;
  via_code: boolean; email: string | null; role: Role | null; post_name: string | null;
}
export interface BlockedPerson { id: string; full_name: string; flat_label: string; by_name: string | null; created_at: string }

export interface SocietyEvent {
  id: string; society_id: string; title: string; details: string | null; place: string | null; starts_at: string;
  visibility: 'society' | 'open'; status: 'active' | 'cancelled'; leftover_note: string | null;
  created_by: string; collection_id: string | null; amount_paise: number | null; can_manage: boolean;
}
export interface PublicEvent {
  event_id: string; society_id: string; society_name: string; city: string | null; title: string;
  details: string | null; place: string | null; starts_at: string; status: 'active' | 'cancelled'; my_people_count: number | null;
}
export interface EventGuest { id: string; guest_name: string; people_count: number }
export interface MyDue {
  charge_id: string; flat_id: string; flat_label: string; collection_id: string; title: string; event_id: string | null;
  amount_paise: number; due_on: string | null; included: boolean; state: ChargeState;
  receipt_no: number | null; paid_on: string | null; ledger_id: string | null;
}
/** Group numbers, safe for every member. */
export interface CollectionTotals {
  collection_id: string; title: string; event_id: string | null; amount_paise: number; due_on: string | null;
  status: 'open' | 'cancelled'; can_manage: boolean;
  homes_total: number; homes_included: number; homes_paid: number; homes_waiting: number;
  expected_paise: number; received_paise: number;
}
export interface Charge {
  id: string; flat_id: string; flat_label: string; people: string; amount_paise: number; included: boolean;
  state: ChargeState; claimed_method: Method | null; claimed_ref: string | null; ledger_id: string | null; is_mine: boolean;
}
export interface MoneySummary { collected_paise: number; spent_paise: number; left_paise: number }
export interface MoneyRow {
  id: string; entry_no: number | null; kind: 'income' | 'expense'; amount_paise: number; title: string; note: string | null;
  category: string | null; method: Method | null; happened_on: string | null; photo_path: string | null;
  recorded_by: string | null; approved_by: string | null; flat_label: string | null;
  homes_count: number | null; is_group: boolean; reverses_no: number | null; reversed: boolean; can_reverse: boolean;
}
export interface ExpenseRequest {
  id: string; amount_paise: number; category: string; note: string | null; method: Method; photo_path: string | null;
  happened_on: string; entered_by_name: string; mine: boolean;
}
export interface MonthCheck {
  id: string; month: string; app_balance_paise: number; bank_paise: number; cash_paise: number;
  difference_paise: number; photo_path: string | null; checked_by_name: string; created_at: string;
}
export interface Notice { id: string; title: string; body: string; author: string; created_at: string }
export type NotificationType =
  | 'notice' | 'event' | 'due' | 'payment_confirmed' | 'payment_rejected' | 'payment_reversed' | 'join_request'
  | 'joined' | 'powers_needed' | 'expense_waiting' | 'payment_disputed' | 'member_blocked';
/** params: title, amount_paise, name, flat, by, ledger_id, event_id, collection_id: whichever apply. */
export interface AppNotification {
  id: string; society_id: string; type: NotificationType; params: Record<string, string | number | null>;
  read_at: string | null; created_at: string;
}
export type ErrorCode =
  | 'NOT_ALLOWED' | 'BAD_CODE' | 'TOO_MANY_TRIES' | 'ALREADY_JOINED' | 'LAST_ADMIN' | 'OWN_PAYMENT' | 'OWN_EXPENSE'
  | 'NOT_FOUND' | 'BAD_INPUT' | 'ALREADY_DONE' | 'DUPLICATE_FLAT' | 'TOO_FEW_MEMBERS' | 'HAS_PAYMENT' | 'OFFLINE' | 'UNKNOWN';
