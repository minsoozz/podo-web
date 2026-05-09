export type ConcertEventStatus = 'SCHEDULED' | 'CANCELLED' | 'POSTPONED' | 'ENDED';
export type ConcertEventVisibility = 'DRAFT' | 'PUBLISHED' | 'HIDDEN';

export interface ConcertEventSummary {
  id: number;
  artistName: string;
  eventName: string;
  venueName: string;
  eventDateTime: string;
  timezone: string;
  posterImageUrl?: string | null;
  status: ConcertEventStatus;
}

export interface ConcertEventResponse extends ConcertEventSummary {
  visibility: ConcertEventVisibility;
  sourceType: string;
  createdAt: string;
  updatedAt: string;
  reservationOpenAt?: string | null;
  bookingUrl?: string | null;
  description?: string | null;
  sourceLink?: string | null;
}

export interface ConcertCalendarDay {
  date: string;
  eventCount: number;
  events: ConcertEventSummary[];
}

export interface ConcertCalendarMonthResponse {
  year: number;
  month: number;
  days: ConcertCalendarDay[];
}

export interface AdminConcertEventListResponse {
  content: ConcertEventResponse[];
  page: number;
  size: number;
  totalElements: number;
}

export interface AdminCreateConcertEventRequest {
  artistName: string;
  eventName: string;
  venueName: string;
  eventDateTime: string;
  timezone: string;
  posterImageUrl?: string;
  reservationOpenAt?: string;
  bookingUrl?: string;
  description?: string;
  sourceLink?: string;
  status: ConcertEventStatus;
  visibility: ConcertEventVisibility;
}

export type AdminUpdateConcertEventRequest = Partial<AdminCreateConcertEventRequest>;

export const concertEventStatuses: ConcertEventStatus[] = ['SCHEDULED', 'POSTPONED', 'CANCELLED', 'ENDED'];
export const concertEventVisibilities: ConcertEventVisibility[] = ['DRAFT', 'PUBLISHED', 'HIDDEN'];

export function getConcertEventDate(event: Pick<ConcertEventSummary, 'eventDateTime'>) {
  return event.eventDateTime.slice(0, 10);
}

export function getConcertEventTime(event: Pick<ConcertEventSummary, 'eventDateTime'>) {
  return event.eventDateTime.slice(11, 16);
}

export function formatConcertMonthLabel(year: number, month: number) {
  return `${String(month).padStart(2, '0')}월 ${year}`;
}

export function formatConcertDayLabel(date: string) {
  const [year, month, day] = date.split('-').map(Number);
  const weekday = new Intl.DateTimeFormat('ko-KR', {
    timeZone: 'Asia/Seoul',
    weekday: 'short',
  }).format(new Date(Date.UTC(year, month - 1, day)));
  return `${month}월 ${day}일 ${weekday}`;
}
