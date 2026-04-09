import famousQuotesData from "@/data/famous-quotes.json";

export interface FamousQuote {
  quote: string;
  source: string;
}

const data = famousQuotesData as Record<string, FamousQuote[]>;

export function getFamousQuotes(authorName: string): FamousQuote[] {
  return data[authorName] ?? [];
}

export function getAllFamousQuoteAuthors(): string[] {
  return Object.keys(data);
}
