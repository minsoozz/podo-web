export type SupportTicketCategory = 'ACCOUNT' | 'CHAT' | 'EXCHANGE' | 'OTHER';
export type SupportTicketStatus = 'OPEN' | 'RESOLVED';

export interface CreateSupportTicketRequest {
  category: SupportTicketCategory;
  contactPhone: string;
  message: string;
}

export interface SupportTicket {
  id: number;
  userId?: number | null;
  category: SupportTicketCategory;
  contactPhone: string;
  message: string;
  status: SupportTicketStatus;
  createdAt: string;
  updatedAt: string;
}

export interface SupportTicketListResponse {
  content: SupportTicket[];
  hasNext: boolean;
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}
