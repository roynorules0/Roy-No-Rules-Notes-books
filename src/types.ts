export interface Note {
  id: string;
  subject: string;
  chapter: string;
  thumbnail: string;
  pageCount: number;
  authorId: string;
  createdAt: any;
  isPinned?: boolean;
}

export enum ReaderTheme {
  DARK = 'dark',
  PAPER = 'paper'
}

export interface Page {
  id: string;
  url: string;
  index: number;
}
