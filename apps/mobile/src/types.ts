export type View = 'day' | 'month' | 'year' | 'important';

export type TabMode = 'all' | 'notes' | 'tasks';

export type Note = {
  _id: string;
  body: string;
  photoIds: string[];
  photoUrls: string[];
  important: boolean;
  createdAt: number;
  ownerId: string;
  isLocked?: boolean;
};

export interface Task {
  _id: string;
  ownerId: string;
  title: string;
  detail?: string;
  time?: string;
  date: string;
  done: boolean;
  createdAt: number;
  updatedAt?: number;
}

export type DraftPhoto =
  | { kind: 'stored'; storageId: string; url: string }
  | { kind: 'new'; uri: string; mimeType?: string };
