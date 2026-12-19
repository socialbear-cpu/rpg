export interface SystemCurrency {
  id: string;
  code: string;
  name: string;
  symbol: string;
  image_url: string | null;
  precision: number;
  active: boolean;
  revision: number;
  balance: string | null;
}

export interface CurrencyRate {
  from_currency_id: string;
  to_currency_id: string;
  rate: string;
  active: boolean;
  revision: number;
}

export interface CurrencyHistoryEntry {
  id: string;
  currency_id: string;
  amount: string;
  balance_after: string;
  source_type: string;
  source_id: string;
  currency_name_snapshot: string;
  item_name_snapshot: string | null;
  created_at: string;
}

export interface SystemCurrencyWallet {
  status: 'ok';
  currencies: SystemCurrency[];
  rates: CurrencyRate[];
  entries: CurrencyHistoryEntry[];
  has_more: boolean;
}

export interface SystemCurrencyInput {
  code: string;
  name: string;
  symbol: string;
  image_url: string | null;
  precision: number;
  active: boolean;
  expected_revision: number;
}

export interface CurrencyRateInput {
  from_currency_id: string;
  to_currency_id: string;
  rate: string;
  active: boolean;
  expected_revision: number;
}

export interface CurrencyExchangeInput {
  request_id: string;
  from_currency_id: string;
  to_currency_id: string;
  amount: string;
  rate_revision: number;
}

export interface CurrencyConfigurationResult {
  status: 'ok';
  revision: number;
}

export interface CurrencyExchangeReceipt {
  status: 'exchanged';
  exchange_id: string;
  debited: string;
  credited: string;
  from_balance: string;
  to_balance: string;
}
