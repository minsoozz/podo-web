import type {
  ConcertEventStatus,
  ConcertEventVisibility,
} from '@/entities/concert-event/model/concert-event';
import type { ExchangeStatus } from '@/entities/exchange-request/model/exchange-request';
import type { ChatRoomStatus } from '@/entities/chat/model/chat';

export const concertEventStatusLabels: Record<ConcertEventStatus, string> = {
  CANCELLED: '취소',
  ENDED: '종료',
  POSTPONED: '연기',
  SCHEDULED: '예정',
};

export const concertEventVisibilityLabels: Record<ConcertEventVisibility, string> = {
  DRAFT: '임시 저장',
  HIDDEN: '숨김',
  PUBLISHED: '공개',
};

export const exchangeStatusLabels: Record<ExchangeStatus, string> = {
  CANCELLED: '취소됨',
  EXPIRED: '만료됨',
  MATCHED: '매칭 완료',
  OPEN: '교환 가능',
};

const chatRoomStatusLabels = {
  ACTIVE: '대화 가능',
  CLOSED: '종료됨',
  READ_ONLY: '읽기 전용',
} as const;

const sourceTypeLabels: Record<string, string> = {
  ADMIN: '관리자 등록',
  EXTERNAL: '외부 연동',
  IMPORTED: '가져온 데이터',
  MANUAL: '수동 입력',
  USER: '사용자 등록',
};

export function getConcertEventStatusLabel(status: ConcertEventStatus) {
  return concertEventStatusLabels[status] ?? status;
}

export function getConcertEventVisibilityLabel(visibility: ConcertEventVisibility) {
  return concertEventVisibilityLabels[visibility] ?? visibility;
}

export function getConcertEventSourceTypeLabel(sourceType: string) {
  return sourceTypeLabels[sourceType] ?? sourceType;
}

export function getExchangeStatusLabel(status: ExchangeStatus) {
  return exchangeStatusLabels[status] ?? status;
}

export function getExchangeChatBlockedReason(status: ExchangeStatus) {
  if (status === 'MATCHED') {
    return '이미 매칭이 완료된 교환글이라 새 채팅을 시작할 수 없습니다.';
  }

  if (status === 'CANCELLED') {
    return '취소된 교환글이라 새 채팅을 시작할 수 없습니다.';
  }

  if (status === 'EXPIRED') {
    return '만료된 교환글이라 새 채팅을 시작할 수 없습니다.';
  }

  return '채팅을 시작할 수 있는 교환글입니다.';
}

export function getChatRoomStatusLabel(status: keyof typeof chatRoomStatusLabels) {
  return chatRoomStatusLabels[status] ?? status;
}

export function getChatRoomStatusTone(status: keyof typeof chatRoomStatusLabels) {
  if (status === 'ACTIVE') {
    return 'success';
  }

  if (status === 'READ_ONLY') {
    return 'warning';
  }

  return 'muted';
}

export function getChatRoomReadOnlyReason(status: ChatRoomStatus) {
  if (status === 'CLOSED') {
    return '이 대화는 종료되어 새 메시지를 보낼 수 없습니다.';
  }

  if (status === 'READ_ONLY') {
    return '연결된 교환글이 종료 상태라 기존 대화만 확인할 수 있습니다.';
  }

  return '현재 대화를 계속 진행할 수 있습니다.';
}

export function formatChatTimestamp(value?: string | null) {
  if (!value) {
    return '';
  }

  const date = parseDateTimeAsKoreanTime(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat('ko-KR', {
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    month: 'short',
    timeZone: 'Asia/Seoul',
  }).format(date);
}

export function formatMessageTime(value: string) {
  const date = parseDateTimeAsKoreanTime(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat('ko-KR', {
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'Asia/Seoul',
  }).format(date);
}

export function formatKoreanDateTime(value?: string | null) {
  if (!value) {
    return '';
  }

  const date = parseDateTimeAsKoreanTime(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  const parts = getKoreanDateTimeParts(date);

  return `${parts.year}.${parts.month}.${parts.day} (${parts.weekday}) ${parts.hour}:${parts.minute}`;
}

function getKoreanDateTimeParts(date: Date) {
  const parts = new Intl.DateTimeFormat('ko-KR', {
    day: '2-digit',
    hour: '2-digit',
    hour12: false,
    hourCycle: 'h23',
    minute: '2-digit',
    month: '2-digit',
    timeZone: 'Asia/Seoul',
    weekday: 'short',
    year: 'numeric',
  }).formatToParts(date);

  const valueByType = Object.fromEntries(parts.map((part) => [part.type, part.value]));

  return {
    day: valueByType.day ?? '',
    hour: valueByType.hour ?? '',
    minute: valueByType.minute ?? '',
    month: valueByType.month ?? '',
    weekday: valueByType.weekday ?? '',
    year: valueByType.year ?? '',
  };
}

function parseDateTimeAsKoreanTime(value: string) {
  const localDateTimeMatch = value.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/);

  if (localDateTimeMatch) {
    const [, year, month, day, hour, minute, second = '0'] = localDateTimeMatch;

    return new Date(Date.UTC(
      Number(year),
      Number(month) - 1,
      Number(day),
      Number(hour) - 9,
      Number(minute),
      Number(second),
    ));
  }

  return new Date(value);
}
