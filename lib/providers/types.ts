import { Category, SourceType } from "@prisma/client";

export interface RawItem {
  category: Category;
  sourceType: SourceType;
  title: string;
  url: string;
  publisher?: string;
  publishedAt?: Date;
  summary?: string;
  keywords?: string[];
  relatedTickers?: string[];
  relatedProducts?: string[];
  rawMeta?: Record<string, unknown>;
}

export interface Provider {
  name: string;
  fetch(): Promise<RawItem[]>;
}
