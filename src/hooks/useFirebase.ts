import { useState, useEffect } from 'react';
import { db } from '../lib/firebase';
import { collection, query, orderBy, onSnapshot } from 'firebase/firestore';
import { Note, Page } from '../types';
import { handleFirestoreError, OperationType } from '../lib/errorHandlers';

export function usePages(noteId: string | null) {
  const [pages, setPages] = useState<Page[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!noteId || !db) return;

    const q = query(collection(db, `notes/${noteId}/pages`), orderBy('index', 'asc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Page));
      setPages(data);
      setLoading(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, `notes/${noteId}/pages`);
    });

    return () => unsubscribe();
  }, [noteId]);

  return { pages, loading };
}

export function useNotes() {
  const [notes, setNotes] = useState<Note[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let unsubscribe: () => void;

    const checkDb = () => {
      if (db) {
        const q = query(collection(db, 'notes'), orderBy('createdAt', 'desc'));
        unsubscribe = onSnapshot(q, (snapshot) => {
          const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Note));
          setNotes(data);
          setLoading(false);
        }, (error) => {
          handleFirestoreError(error, OperationType.LIST, 'notes');
        });
        return true;
      }
      return false;
    };

    if (!checkDb()) {
      const interval = setInterval(() => {
        if (checkDb()) {
          clearInterval(interval);
        }
      }, 100);
      return () => {
        clearInterval(interval);
        if (unsubscribe) unsubscribe();
      };
    }

    return () => {
      if (unsubscribe) unsubscribe();
    };
  }, []);

  return { notes, loading };
}
