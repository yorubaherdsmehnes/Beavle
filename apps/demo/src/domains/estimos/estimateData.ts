// EstimOS Lite PDF input. All figures come from the Beavle engine API; nothing is priced in this app.
export interface EstimateData {
  brand: string;
  house: string;
  size: string;
  location: string;
  finish: string;
  currency: string;
  total: number;
  materials: number;
  labour: number;
  ratesDate: string;
}
