import { theme } from '@/shared/config/theme';

export interface HomePostItem {
  id: string;
  user: string;
  time: string;
  title: string;
  detail: string;
  have: string;
  want: string;
}

export const homePosts: HomePostItem[] = [
  {
    id: '1',
    user: 'User_992',
    time: '2분 전',
    title: 'Taylor Swift | The Eras Tour',
    detail: '도쿄돔 • 2023년 11월 24일',
    have: 'A4구역, 12열',
    want: 'Floor VIP 1',
  },
  {
    id: '2',
    user: 'MusicFanatic',
    time: '15분 전',
    title: 'Coldplay: Music of the Spheres',
    detail: '라자망갈라 • 2023년 12월 2일',
    have: '스탠딩 L',
    want: 'CAT 1(지정석)',
  },
];

export interface ExploreTicketItem {
  id: string;
  title: string;
  location: string;
  added: string;
  price: string;
  badge?: { label: string; tone: 'green' | 'purple' };
}

export const exploreTickets: ExploreTicketItem[] = [
  {
    id: '1',
    title: '2x Taylor Swift - E…',
    location: 'A4구역 12열 • 로스앤젤레스',
    added: '2시간 전 등록',
    price: '$450',
    badge: { label: '인증', tone: 'green' },
  },
  {
    id: '2',
    title: '1x Snarky Puppy W…',
    location: '플로어 스탠딩 • 시카고',
    added: '5시간 전 등록',
    price: '$85',
    badge: { label: '프리미엄', tone: 'purple' },
  },
  {
    id: '3',
    title: '4x Arctic Monkeys',
    location: '어퍼 티어 B • 런던',
    added: '12시간 전 등록',
    price: '$210',
  },
  {
    id: '4',
    title: '2x Blackpink - Bor…',
    location: 'VIP 패키지 • 서울',
    added: '1일 전 등록',
    price: '$600',
    badge: { label: '인증', tone: 'green' },
  },
  {
    id: '5',
    title: '2x Tame Impala',
    location: '일반 입장 • 시드니',
    added: '1일 전 등록',
    price: '$140',
  },
];

export const explorePosterColors = [
  theme.colors.dangerContainer,
  theme.colors.warningContainer,
  theme.colors.infoContainer,
  theme.colors.hiddenContainer,
  theme.colors.tertiaryContainer,
];

export interface CalendarEventItem {
  id: string;
  active: boolean;
  date: string;
  name: string;
  place: string;
  posts: string;
  time: string;
}

export const calendarEvents: CalendarEventItem[] = [
  {
    id: '1',
    active: true,
    date: '2023-10-05',
    name: 'Arctic Monkeys',
    place: '웸블리 스타디움',
    posts: '교환글 2건',
    time: '19:30',
  },
  {
    id: '2',
    active: true,
    date: '2023-10-05',
    name: 'Tame Impala',
    place: 'O2 아레나',
    posts: '교환글 1건',
    time: '20:00',
  },
  {
    id: '3',
    active: false,
    date: '2023-10-05',
    name: 'Lana Del Rey',
    place: '로열 앨버트 홀',
    posts: '활성 교환글 없음',
    time: '19:00',
  },
  {
    id: '4',
    active: true,
    date: '2023-10-11',
    name: 'Coldplay',
    place: '내셔널 스타디움',
    posts: '교환글 3건',
    time: '20:00',
  },
];

export const calendarPosterColors = [
  theme.colors.warning,
  theme.colors.adminHero,
  theme.colors.adminTextSoft,
];
