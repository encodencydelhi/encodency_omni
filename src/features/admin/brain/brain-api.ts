import { apiClient } from "@/lib/api/client";
import { companyScopeHeaders } from "@/lib/api/company-scope";
import type { Quote } from '@/features/admin/growth/growth-api';

export interface BrainService { name: string; description: string; price: string }
export interface BrainFaq { q: string; a: string }
export interface BrainProfile {
  about: string;
  services: BrainService[];
  hours: string;
  serviceAreas: string;
  audience: string;
  contact: { phone: string; whatsapp: string; email: string; website: string; address: string };
  tone: string;
  languages: string[];
  offers: string;
  doSay: string[];
  dontSay: string[];
  faqs: BrainFaq[];
}
export interface BrainResponse {
  client: { name: string; website: string | null };
  profile: BrainProfile;
  updatedAt: string | null;
  updatedBy: string | null;
  /** False until the server's database update for the Brain has been applied. */
  ready: boolean;
  empty: boolean;
}
export interface BrainDraft { profile: BrainProfile; websiteRead: boolean; websiteNote: string | null; tokensConsumed: number }

const headers = (companyId: string, clientId: string) => companyScopeHeaders(companyId, { "x-client-id": clientId });

/** The selected client's Brain (GET/PUT /client-brain) and the AI draft from its website (POST /client-brain/draft). */
export const brainApi = {
  get: (companyId: string, clientId: string, signal?: AbortSignal) => apiClient.request<BrainResponse>({ method: "GET", path: "/client-brain", headers: headers(companyId, clientId), signal }),
  save: (companyId: string, clientId: string, profile: BrainProfile) => apiClient.request<BrainResponse>({ method: "PUT", path: "/client-brain", headers: headers(companyId, clientId), body: { profile } }),
  estimate: (companyId:string,clientId:string,mode:'full'|'compact')=>apiClient.request<Quote>({method:'POST',path:'/client-brain/estimate',headers:headers(companyId,clientId),body:{mode}}),
  draft: (companyId: string, clientId: string,options?:{mode:'full'|'compact';quoteHash:string}) => apiClient.request<BrainDraft>({ method: "POST", path: "/client-brain/draft", headers: headers(companyId, clientId), body: options??{} }),
};

export const BRAIN_LIMITS = { about: 1500, serviceName: 140, serviceDescription: 300, servicePrice: 60, services: 40, hours: 300, serviceAreas: 300, audience: 300, tone: 200, offers: 600, rule: 200, rules: 20, faqQ: 200, faqA: 600, faqs: 30 } as const;
