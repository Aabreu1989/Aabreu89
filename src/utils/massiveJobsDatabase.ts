export interface ProtectedJobRecord {
  id: string;
  title: string;
  company: string | null;
  location: string;
  description: string;
  source_name: string;
  source_url: string;
  tags: string[];
  category: string;
  work_topic: string;
  salary_range: string | null;
  is_active: boolean;
  created_at: string;
}

// Legacy static job snapshot entries (> 3 months old from Jul-Aug 2026) removed; live job_posts come from Supabase/sync-jobs.
export const PROTECTED_JOBS: ProtectedJobRecord[] = [];
