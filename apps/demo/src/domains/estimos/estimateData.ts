// EstimOS Lite figures. Edit here to update the demo; there is no database behind the demo.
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

export const ESTIMATE_DATA: EstimateData = {
  brand: "EstimOS",
  house: "2-bedroom bungalow",
  size: "about 120 sqm",
  location: "Abuja",
  finish: "Affordable",
  currency: "NGN",
  total: 28913072,
  materials: 25403559,
  labour: 3509513,
  ratesDate: "October 2026",
};
