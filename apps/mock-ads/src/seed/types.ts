/** All money fields are integer minor units (cents), per ADR-010. */
export interface DailyMetric {
  date: string;
  spendMinor: number;
  clicks: number;
  conversions: number;
  conversionValueMinor: number;
}

export interface Campaign {
  id: string;
  name: string;
  status: 'ACTIVE' | 'PAUSED';
  dailyBudgetMinor: number;
  metrics: DailyMetric[];
}

export interface Account {
  id: string;
  campaigns: Campaign[];
}

export interface SeedState {
  accounts: Account[];
}
