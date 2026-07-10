import { Provider } from "./types";
import { naverEconomyProvider } from "./naver-economy";
import { naverShoppingProvider } from "./naver-shopping";

export const allProviders: Provider[] = [
  naverEconomyProvider,
  naverShoppingProvider,
];

export type { Provider, RawItem } from "./types";
