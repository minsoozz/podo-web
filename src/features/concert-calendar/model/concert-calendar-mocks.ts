import type {
  AdminConcertEventListResponse,
  ConcertCalendarMonthResponse,
  ConcertEventResponse,
  AdminCreateConcertEventRequest,
  AdminUpdateConcertEventRequest,
} from '@/entities/concert-event/model/concert-event';

export const demoConcertCalendarMonth: ConcertCalendarMonthResponse = {
  year: 2026,
  month: 4,
  days: [
    {
      date: '2026-04-01',
      eventCount: 2,
      events: [
        {
          artistName: 'IU',
          eventDateTime: '2026-04-01T19:30:00',
          eventName: 'IU Encore Concert',
          id: 12,
          posterImageUrl: 'https://images.unsplash.com/photo-1501386761578-eac5c94b800a?w=800',
          status: 'SCHEDULED',
          timezone: 'Asia/Seoul',
          venueName: 'KSPO DOME',
        },
        {
          artistName: 'IU',
          eventDateTime: '2026-04-01T14:00:00',
          eventName: 'IU Encore Concert',
          id: 13,
          posterImageUrl: 'https://images.unsplash.com/photo-1493225457124-a3eb161ffa5f?w=800',
          status: 'SCHEDULED',
          timezone: 'Asia/Seoul',
          venueName: 'KSPO DOME',
        },
      ],
    },
    {
      date: '2026-04-11',
      eventCount: 1,
      events: [
        {
          artistName: 'Coldplay',
          eventDateTime: '2026-04-11T20:00:00',
          eventName: 'Coldplay Live',
          id: 14,
          posterImageUrl: 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=800',
          status: 'POSTPONED',
          timezone: 'Asia/Seoul',
          venueName: 'Seoul Olympic Stadium',
        },
      ],
    },
    {
      date: '2026-04-19',
      eventCount: 1,
      events: [
        {
          artistName: 'NewJeans',
          eventDateTime: '2026-04-19T18:30:00',
          eventName: 'NewJeans Fan Meeting',
          id: 15,
          posterImageUrl: 'https://images.unsplash.com/photo-1501612780327-45045538702b?w=800',
          status: 'CANCELLED',
          timezone: 'Asia/Seoul',
          venueName: 'Jamsil Indoor Stadium',
        },
      ],
    },
  ],
};

export const demoConcertEventList: AdminConcertEventListResponse = {
  content: [
    {
      artistName: 'IU',
      createdAt: '2026-03-28T09:00:00',
      description: '서울 앙코르 콘서트',
      eventDateTime: '2026-04-01T19:30:00',
      eventName: 'IU Encore Concert',
      id: 12,
      posterImageUrl: 'https://images.unsplash.com/photo-1501386761578-eac5c94b800a?w=800',
      reservationOpenAt: '2026-03-20T20:00:00',
      sourceLink: 'https://example.com/i-u-encore',
      sourceType: 'ADMIN',
      status: 'SCHEDULED',
      timezone: 'Asia/Seoul',
      updatedAt: '2026-03-28T09:00:00',
      venueName: 'KSPO DOME',
      visibility: 'PUBLISHED',
      bookingUrl: 'https://booking.example.com/iu',
    },
    {
      artistName: 'Coldplay',
      createdAt: '2026-03-22T09:00:00',
      description: '연기된 공연 예시',
      eventDateTime: '2026-04-11T20:00:00',
      eventName: 'Coldplay Live',
      id: 14,
      posterImageUrl: 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=800',
      reservationOpenAt: '2026-03-10T18:00:00',
      sourceLink: 'https://example.com/coldplay',
      sourceType: 'ADMIN',
      status: 'POSTPONED',
      timezone: 'Asia/Seoul',
      updatedAt: '2026-03-29T12:30:00',
      venueName: 'Seoul Olympic Stadium',
      visibility: 'PUBLISHED',
      bookingUrl: 'https://booking.example.com/coldplay',
    },
  ],
  page: 0,
  size: 20,
  totalElements: 2,
};

export const blankConcertEvent: ConcertEventResponse = {
  artistName: '',
  createdAt: '',
  description: '',
  eventDateTime: '',
  eventName: '',
  id: 0,
  posterImageUrl: '',
  reservationOpenAt: '',
  sourceLink: '',
  sourceType: 'ADMIN',
  status: 'SCHEDULED',
  timezone: 'Asia/Seoul',
  updatedAt: '',
  venueName: '',
  visibility: 'DRAFT',
  bookingUrl: '',
};

export function cloneDemoConcertEventList() {
  return structuredClone(demoConcertEventList);
}

export function cloneDemoConcertCalendarMonth() {
  return structuredClone(demoConcertCalendarMonth);
}

export function createDemoConcertEvent(
  request: AdminCreateConcertEventRequest,
  id: number,
): ConcertEventResponse {
  const now = '2026-04-04T12:00:00';

  return {
    artistName: request.artistName,
    bookingUrl: request.bookingUrl,
    createdAt: now,
    description: request.description,
    eventDateTime: request.eventDateTime,
    eventName: request.eventName,
    id,
    posterImageUrl: request.posterImageUrl,
    reservationOpenAt: request.reservationOpenAt,
    sourceLink: request.sourceLink,
    sourceType: 'ADMIN',
    status: request.status,
    timezone: request.timezone,
    updatedAt: now,
    venueName: request.venueName,
    visibility: request.visibility,
  };
}

export function patchDemoConcertEvent(
  existing: ConcertEventResponse,
  request: AdminUpdateConcertEventRequest,
): ConcertEventResponse {
  return {
    ...existing,
    ...request,
    artistName: request.artistName ?? existing.artistName,
    bookingUrl: request.bookingUrl ?? existing.bookingUrl,
    description: request.description ?? existing.description,
    eventDateTime: request.eventDateTime ?? existing.eventDateTime,
    eventName: request.eventName ?? existing.eventName,
    posterImageUrl: request.posterImageUrl ?? existing.posterImageUrl,
    reservationOpenAt: request.reservationOpenAt ?? existing.reservationOpenAt,
    sourceLink: request.sourceLink ?? existing.sourceLink,
    status: request.status ?? existing.status,
    timezone: request.timezone ?? existing.timezone,
    updatedAt: '2026-04-04T12:00:00',
    venueName: request.venueName ?? existing.venueName,
    visibility: request.visibility ?? existing.visibility,
  };
}

export function upsertDemoConcertEvent(event: ConcertEventResponse) {
  const eventIndex = demoConcertEventList.content.findIndex((item) => item.id === event.id);

  if (eventIndex >= 0) {
    demoConcertEventList.content[eventIndex] = event;
  } else {
    demoConcertEventList.content = [event, ...demoConcertEventList.content];
    demoConcertEventList.totalElements += 1;
  }

  const date = event.eventDateTime.slice(0, 10);
  const day = demoConcertCalendarMonth.days.find((item) => item.date === date);

  if (day) {
    const dayEventIndex = day.events.findIndex((item) => item.id === event.id);
    if (dayEventIndex >= 0) {
      day.events[dayEventIndex] = event;
    } else {
      day.events = [event, ...day.events];
      day.eventCount = day.events.length;
    }
    return;
  }

  demoConcertCalendarMonth.days = [
    {
      date,
      eventCount: 1,
      events: [event],
    },
    ...demoConcertCalendarMonth.days,
  ];
}

export function removeDemoConcertEvent(id: number) {
  const nextContent = demoConcertEventList.content.filter((item) => item.id !== id);
  demoConcertEventList.content = nextContent;
  demoConcertEventList.totalElements = nextContent.length;

  demoConcertCalendarMonth.days = demoConcertCalendarMonth.days
    .map((day) => {
      const nextEvents = day.events.filter((event) => event.id !== id);
      return {
        ...day,
        eventCount: nextEvents.length,
        events: nextEvents,
      };
    })
    .filter((day) => day.eventCount > 0);
}
