// EstimOS Lite. The figures are computed live from the same rates and quantity model as EstimOS
// (engine/boqEngine.ts + src/config/constants/begin.json), so there is no database behind the demo.
// Edit RATES_DATE when begin.json's rates are refreshed.
export const RATES_DATE = "October 2026";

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
