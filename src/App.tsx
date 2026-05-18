import React, { useState, useEffect } from 'react';
import { BookOpen, LogOut, Plus, Search, Layers, Clock, Settings, ChevronRight, X, Trash2, Pin, PinOff } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { NoteUploader } from './components/Upload/NoteUploader';
import { PersonalReader } from './components/Reader/PersonalReader';
import { LockScreen } from './components/Auth/LockScreen';
import { useNotes } from './hooks/useFirebase';
import { Note } from './types';
import { cn } from './lib/utils';
import { db } from './lib/firebase';
import { doc, deleteDoc, collection, getDocs, writeBatch, updateDoc } from 'firebase/firestore';
import { handleFirestoreError, OperationType } from './lib/errorHandlers';

export default function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [addingPagesToId, setAddingPagesToId] = useState<string | null>(null);
  const [selectedNote, setSelectedNote] = useState<Note | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [isDeleting, setIsDeleting] = useState<string | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const { notes, loading } = useNotes();

  useEffect(() => {
    const auth = localStorage.getItem('personal_notebook_auth');
    if (auth === 'true') setIsAuthenticated(true);
  }, []);

  const handleLogout = () => {
    localStorage.removeItem('personal_notebook_auth');
    setIsAuthenticated(false);
  };

  const handleTogglePin = async (e: React.MouseEvent, note: Note) => {
    e.stopPropagation();
    try {
      await updateDoc(doc(db, 'notes', note.id), {
        isPinned: !note.isPinned
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `notes/${note.id}`);
    }
  };

  const handleDelete = async (noteId: string) => {
    setIsDeleting(noteId);
    setDeleteConfirmId(null);
    try {
      const pagesRef = collection(db, `notes/${noteId}/pages`);
      const pagesSnap = await getDocs(pagesRef);
      const batch = writeBatch(db);
      pagesSnap.docs.forEach((snap) => batch.delete(snap.ref));
      await batch.commit();
      await deleteDoc(doc(db, 'notes', noteId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `notes/${noteId}`);
    } finally {
      setIsDeleting(null);
    }
  };

  if (!isAuthenticated) {
    return <LockScreen onUnlock={() => setIsAuthenticated(true)} />;
  }

  // Filter and Sort: Pinned first, then by date
  const filteredNotes = notes
    .filter(n => 
      n.subject.toLowerCase().includes(searchQuery.toLowerCase()) ||
      n.chapter.toLowerCase().includes(searchQuery.toLowerCase())
    )
    .sort((a, b) => {
      if (a.isPinned && !b.isPinned) return -1;
      if (!a.isPinned && b.isPinned) return 1;
      return 0; // Maintain secondary date sort from query
    });

  return (
    <div className="min-h-screen bg-[#050507] text-slate-200 font-sans selection:bg-emerald-500/30 overflow-x-hidden pb-20 relative">
      {/* Texture Overlay */}
      <div className="fixed inset-0 pointer-events-none opacity-[0.03] bg-[url('https://www.transparenttextures.com/patterns/felt.png')] z-0" />
      
      {/* Background decoration */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden">
        <div className="absolute top-0 -left-1/4 w-1/2 h-1/2 bg-emerald-500/5 blur-[120px] rounded-full animate-pulse" />
        <div className="absolute bottom-0 -right-1/4 w-1/2 h-1/2 bg-indigo-500/5 blur-[120px] rounded-full animate-pulse" style={{ animationDelay: '2s' }} />
      </div>

      <nav className="sticky top-0 z-40 bg-[#050507]/80 backdrop-blur-xl border-b border-white/5 px-4 sm:px-6 py-4 flex flex-col sm:flex-row gap-4 sm:items-center justify-between shadow-2xl">
        <div className="flex items-center justify-between w-full sm:w-auto">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-emerald-500/10 rounded-xl flex items-center justify-center border border-emerald-500/20 shadow-[0_0_15px_rgba(16,185,129,0.2)]">
              <BookOpen className="text-emerald-400" size={24} />
            </div>
            <div>
              <h1 className="text-sm font-bold tracking-tight text-white leading-none">Personal Notes</h1>
              <p className="text-[9px] text-emerald-500/50 font-mono tracking-widest uppercase mt-1">Roy-Notebook-OS</p>
            </div>
          </div>

          <button 
            onClick={handleLogout}
            className="sm:hidden p-2.5 bg-white/5 hover:bg-white/10 border border-white/5 rounded-xl text-slate-500"
          >
            <LogOut size={18} />
          </button>
        </div>

        <div className="relative flex-1 max-w-xl group">
          <div className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-600 transition-colors group-focus-within:text-emerald-400">
            <Search size={16} />
          </div>
          <input 
            type="text" 
            placeholder="Search subject or chapter..."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            className="w-full bg-white/5 border border-white/10 rounded-2xl py-2.5 pl-12 pr-6 text-sm text-white focus:ring-2 focus:ring-emerald-500/20 outline-none transition-all placeholder:text-slate-700"
          />
        </div>

        <button 
          onClick={handleLogout}
          className="hidden sm:block p-2.5 bg-white/5 hover:bg-white/10 border border-white/5 rounded-xl text-slate-500 hover:text-white transition-all group"
        >
          <LogOut size={18} />
        </button>
      </nav>

      <main className="container mx-auto px-4 sm:px-6 py-8 relative z-10">
        <header className="flex flex-col gap-6 mb-12 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-1">
            <motion.h2 
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              className="text-3xl font-bold tracking-tighter text-white"
            >
              Roy's <span className="text-emerald-400 italic">Vault</span>
            </motion.h2>
            <p className="text-slate-500 text-xs font-medium">Handwritten repository for immediate recall.</p>
          </div>

          <motion.button 
            whileTap={{ scale: 0.98 }}
            onClick={() => setIsUploading(true)}
            className="flex items-center justify-center gap-3 px-8 py-3.5 bg-emerald-500 hover:bg-emerald-400 text-black font-bold rounded-2xl transition-all shadow-xl"
          >
            <Plus size={20} className="stroke-[3]" />
            New Note Bundle
          </motion.button>
        </header>

        <section className="space-y-6">
          <div className="flex items-center justify-between">
            <h3 className="text-[10px] uppercase tracking-[0.4em] font-black text-white/30">
              Collections
            </h3>
            <span className="text-[9px] font-mono text-emerald-500/40 uppercase tracking-widest leading-none">
              {searchQuery ? `FOUND ${filteredNotes.length}` : `TOTAL ${filteredNotes.length}`}
            </span>
          </div>

          {loading ? (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {[1,2,3,4].map(i => (
                <div key={i} className="aspect-[3/4] rounded-2xl bg-white/5 animate-pulse" />
              ))}
            </div>
          ) : filteredNotes.length === 0 ? (
            <div className="text-center py-20 bg-white/5 rounded-[40px] border border-dashed border-white/5">
              <p className="text-[10px] text-slate-600 font-bold uppercase tracking-widest">Vault Empty</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {filteredNotes.map((note, index) => (
                <motion.div 
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: index * 0.05 }}
                  key={note.id}
                  className={cn(
                    "group relative bg-[#0a0c10] rounded-2xl overflow-hidden border transition-all shadow-xl",
                    note.isPinned ? "border-emerald-500/40" : "border-white/5 hover:border-emerald-500/20"
                  )}
                >
                  <div 
                    onClick={() => setSelectedNote(note)}
                    className="aspect-[3/4] relative overflow-hidden cursor-pointer"
                  >
                    <img 
                      src={note.thumbnail} 
                      alt="" 
                      className="w-full h-full object-cover opacity-60 group-hover:opacity-100 group-hover:scale-110 transition-all duration-700"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0a0c10] via-transparent to-transparent" />
                    
                    <div className="absolute bottom-3 left-4 right-4">
                        <p className="text-[8px] text-emerald-400 font-mono tracking-widest uppercase mb-0.5 truncate">{note.subject}</p>
                        <h4 className="text-xs font-bold text-white line-clamp-1 tracking-tight uppercase">{note.chapter}</h4>
                    </div>

                    <div className="absolute top-3 right-3 bg-black/60 backdrop-blur-md px-2 py-0.5 rounded-full border border-white/5 text-[8px] font-bold text-white/70 tracking-widest">
                        {note.pageCount}P
                    </div>

                    {note.isPinned && (
                        <div className="absolute top-3 left-3 bg-emerald-500/20 backdrop-blur-md p-1.5 rounded-lg border border-emerald-500/20 text-emerald-400">
                            <Pin size={10} fill="currentColor" />
                        </div>
                    )}

                    {isDeleting === note.id && (
                        <div className="absolute inset-0 bg-black/80 backdrop-blur-md flex items-center justify-center">
                            <div className="w-5 h-5 border-2 border-emerald-500/20 border-t-emerald-500 rounded-full animate-spin" />
                        </div>
                    )}
                  </div>

                  <div className="px-4 py-3 flex items-center justify-between border-t border-white/5 bg-black/40">
                    <button 
                         onClick={() => setAddingPagesToId(note.id)}
                         className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-slate-400 hover:text-emerald-400 transition-colors py-2 px-3 bg-white/5 rounded-xl border border-white/5"
                    >
                        <Plus size={14} className="stroke-[3]" />
                        <span className="hidden sm:inline">Add Pages</span>
                    </button>
                    
                    <button 
                         onClick={() => setSelectedNote(note)}
                         className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-black bg-emerald-500 px-4 py-2 rounded-xl hover:scale-105 transition-all shadow-lg shadow-emerald-500/10"
                    >
                        <span>Open</span>
                        <ChevronRight size={14} className="stroke-[3]" />
                    </button>
                  </div>

                  {/* Absolute UI Overlays for Card */}
                  <div className="absolute top-3 left-3 flex gap-2 z-20">
                    <button 
                            onClick={(e) => handleTogglePin(e, note)}
                            className={cn(
                                "p-2 backdrop-blur-md rounded-xl border transition-all shadow-lg",
                                note.isPinned 
                                    ? "bg-emerald-500 text-black border-emerald-500" 
                                    : "bg-black/60 text-white/60 hover:text-emerald-400 border-white/20"
                            )}
                            title={note.isPinned ? "Unpin" : "Pin"}
                    >
                            <Pin size={14} fill={note.isPinned ? "currentColor" : "none"} />
                    </button>
                    <button 
                            onClick={(e) => { e.stopPropagation(); setDeleteConfirmId(note.id); }}
                            className="p-2 bg-black/60 backdrop-blur-md rounded-xl text-white/60 hover:text-red-500 border border-white/20 transition-all shadow-lg"
                            title="Delete Notebook"
                    >
                            <Trash2 size={14} />
                    </button>
                  </div>
                </motion.div>
              ))}
            </div>
          )}
        </section>
      </main>

      {/* Delete Confirmation Modal */}
      <AnimatePresence>
        {deleteConfirmId && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-6">
             <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setDeleteConfirmId(null)}
              className="absolute inset-0 bg-black/90 backdrop-blur-sm"
            />
            <motion.div 
               initial={{ scale: 0.95, opacity: 0, y: 10 }}
               animate={{ scale: 1, opacity: 1, y: 0 }}
               exit={{ scale: 0.95, opacity: 0, y: 10 }}
               className="relative w-full max-w-sm bg-[#0a0c10] border border-white/10 rounded-[32px] p-8 text-center shadow-2xl"
            >
                <div className="w-16 h-16 bg-red-500/10 rounded-2xl flex items-center justify-center text-red-500 mx-auto mb-6 border border-red-500/20">
                    <Trash2 size={28} />
                </div>
                <h3 className="text-xl font-bold text-white mb-2">Delete permanently?</h3>
                <p className="text-slate-500 text-sm mb-8">This will wipe all handwritten scans from the vault. This action is irreversible.</p>
                <div className="flex gap-3">
                    <button 
                        onClick={() => setDeleteConfirmId(null)}
                        className="flex-1 py-3.5 bg-white/5 hover:bg-white/10 rounded-xl font-bold text-xs uppercase tracking-widest text-slate-400 transition-all"
                    >
                        Cancel
                    </button>
                    <button 
                        onClick={() => handleDelete(deleteConfirmId)}
                        className="flex-1 py-3.5 bg-red-500 hover:bg-red-600 rounded-xl font-bold text-xs uppercase tracking-widest text-white transition-all shadow-lg"
                    >
                        Delete
                    </button>
                </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Upload/Add Modal */}
      <AnimatePresence>
        {(isUploading || addingPagesToId) && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => { setIsUploading(false); setAddingPagesToId(null); }}
              className="absolute inset-0 bg-black/90 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ scale: 0.95, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 20 }}
              className="relative w-full max-w-2xl bg-[#0a0c10] border border-white/10 rounded-[40px] p-8 sm:p-12 shadow-2xl overflow-y-auto max-h-[90vh]"
            >
              <div className="flex justify-between items-center mb-8">
                <div className="flex items-center gap-4">
                    <div className="w-12 h-12 bg-emerald-500/10 rounded-2xl flex items-center justify-center text-emerald-400">
                        <Plus size={24} />
                    </div>
                    <div>
                        <h3 className="text-xl font-bold text-white tracking-tight">{addingPagesToId ? "Append Segments" : "New Archive"}</h3>
                        <p className="text-[10px] text-slate-500 font-mono uppercase tracking-widest">Roy-OS-Uploader v1.0</p>
                    </div>
                </div>
                <button 
                  onClick={() => { setIsUploading(false); setAddingPagesToId(null); }}
                  className="p-3 bg-white/5 hover:bg-white/10 rounded-2xl text-slate-500 transition-all"
                >
                  <X size={20} />
                </button>
              </div>

              <NoteUploader 
                existingNoteId={addingPagesToId || undefined}
                onSuccess={() => { setIsUploading(false); setAddingPagesToId(null); }} 
              />
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {selectedNote && (
          <PersonalReader 
            note={selectedNote} 
            onClose={() => setSelectedNote(null)} 
          />
        )}
      </AnimatePresence>
    </div>
  );
}

