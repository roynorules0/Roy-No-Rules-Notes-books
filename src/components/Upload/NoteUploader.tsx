import React, { useState, useCallback } from 'react';
import { useDropzone } from 'react-dropzone';
import { Upload, X, Plus, Check, AlertCircle } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { db } from '../../lib/firebase';
import { collection, addDoc, updateDoc, doc, serverTimestamp, runTransaction, getDoc } from 'firebase/firestore';
import { cn } from '../../lib/utils';
import { handleFirestoreError, OperationType } from '../../lib/errorHandlers';

interface NoteUploaderProps {
  existingNoteId?: string;
  onSuccess?: () => void;
}

export function NoteUploader({ existingNoteId, onSuccess }: NoteUploaderProps) {
  const [files, setFiles] = useState<File[]>([]);
  const [uploading, setUploading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [meta, setMeta] = useState({
    subject: '',
    chapter: ''
  });

  const MAX_BATCH = 5;

  const [processingStatus, setProcessingStatus] = useState<{
    total: number;
    current: number;
    step: 'idle' | 'optimizing' | 'syncing';
  }>({ total: 0, current: 0, step: 'idle' });

  const onDrop = useCallback((acceptedFiles: File[]) => {
    setError(null);
    if (acceptedFiles.length + files.length > MAX_BATCH) {
      setError(`Buffer full: Batch limited to ${MAX_BATCH} shards.`);
      const remaining = MAX_BATCH - files.length;
      if (remaining > 0) {
        setFiles(prev => [...prev, ...acceptedFiles.slice(0, remaining)]);
      }
      return;
    }
    setFiles(prev => [...prev, ...acceptedFiles]);
  }, [files]);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'image/jpeg': ['.jpg', '.jpeg'],
      'image/png': ['.png'],
      'image/webp': ['.webp']
    },
    maxFiles: MAX_BATCH
  } as any);

  const removeFile = (index: number) => {
    setFiles(prev => {
      const newFiles = prev.filter((_, i) => i !== index);
      if (newFiles.length <= MAX_BATCH) setError(null);
      return newFiles;
    });
  };

  const compressImage = (file: File, index: number): Promise<string> => {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = (event) => {
        const img = new Image();
        img.src = event.target?.result as string;
        img.onload = () => {
          const canvas = document.createElement('canvas');
          let width = img.width;
          let height = img.height;

          // Smart Scaling: Maintain text resolution but cap extreme sizes
          const MAX_DIM = 2400; 
          if (width > height) {
            if (width > MAX_DIM) {
              height *= MAX_DIM / width;
              width = MAX_DIM;
            }
          } else {
            if (height > MAX_DIM) {
              width *= MAX_DIM / height;
              height = MAX_DIM;
            }
          }

          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          
          // Apply light sharpening for handwritten text clarity
          if (ctx) {
            ctx.imageSmoothingEnabled = true;
            ctx.imageSmoothingQuality = 'high';
            ctx.drawImage(img, 0, 0, width, height);
          }
          
          setProcessingStatus(prev => ({ ...prev, current: index + 1 }));
          
          // Internal conversion to high-clarity WEBP (0.8 quality handles text/diagrams perfectly)
          resolve(canvas.toDataURL('image/webp', 0.8));
        };
      };
    });
  };

  const handleUpload = async () => {
    if (files.length === 0) return;
    if (!existingNoteId && (!meta.subject || !meta.chapter)) return;
    
    setUploading(true);
    setProcessingStatus({ total: files.length, current: 0, step: 'optimizing' });

    try {
      const compressedPages: string[] = [];
      for (let i = 0; i < files.length; i++) {
        const result = await compressImage(files[i], i);
        compressedPages.push(result);
      }
      
      setProcessingStatus(prev => ({ ...prev, step: 'syncing' }));
      let noteId = existingNoteId;

      if (!noteId) {
        // Create new note
        try {
          const noteRef = await addDoc(collection(db, 'notes'), {
            subject: meta.subject.trim(),
            chapter: meta.chapter.trim(),
            thumbnail: compressedPages[0],
            pageCount: 0,
            authorId: 'Roynorules',
            createdAt: serverTimestamp()
          });
          noteId = noteRef.id;
        } catch (err: any) {
          handleFirestoreError(err, OperationType.CREATE, 'notes');
        }
      }

      // Atomic update of page entries and count
      try {
        await runTransaction(db, async (transaction) => {
          const noteRef = doc(db, 'notes', noteId!);
          const noteSnap = await transaction.get(noteRef);
          
          if (!noteSnap.exists()) throw new Error("Note not found");
          
          const currentCount = noteSnap.data().pageCount || 0;
          
          for (let i = 0; i < compressedPages.length; i++) {
            const pageRef = doc(collection(db, `notes/${noteId}/pages`));
            transaction.set(pageRef, {
              url: compressedPages[i],
              index: currentCount + i,
              createdAt: serverTimestamp()
            });
          }
          
          transaction.update(noteRef, {
            pageCount: currentCount + compressedPages.length,
          });
        });
      } catch (err: any) {
        handleFirestoreError(err, OperationType.WRITE, `notes/${noteId}`);
      }

      setSuccess(true);
      setFiles([]);
      setProcessingStatus({ total: 0, current: 0, step: 'idle' });
      setTimeout(() => {
        setSuccess(false);
        if (onSuccess) onSuccess();
      }, 2000);
    } catch (err) {
      console.error("Upload failed", err);
      setError("Sync Interrupted. Batch rollback likely.");
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-8 max-w-2xl mx-auto">
      {!existingNoteId && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-3">
            <label className="text-[10px] font-mono uppercase tracking-[0.2em] text-slate-500 ml-1">Vault Subject</label>
            <input 
              type="text" 
              placeholder="e.g. Physics Core"
              value={meta.subject}
              onChange={e => setMeta({...meta, subject: e.target.value})}
              className="w-full bg-white/5 border border-white/10 rounded-2xl px-5 py-3.5 focus:ring-2 focus:ring-emerald-500/30 outline-none transition-all placeholder:text-slate-700 font-bold"
            />
          </div>
          <div className="space-y-3">
            <label className="text-[10px] font-mono uppercase tracking-[0.2em] text-slate-500 ml-1">Subject Chapter</label>
            <input 
              type="text"
              placeholder="e.g. Quantum Dynamics"
              value={meta.chapter}
              onChange={e => setMeta({...meta, chapter: e.target.value})}
              className="w-full bg-white/5 border border-white/10 rounded-2xl px-5 py-3.5 focus:ring-2 focus:ring-emerald-500/30 outline-none transition-all placeholder:text-slate-700 font-bold"
            />
          </div>
        </div>
      )}

      <div 
        {...getRootProps()} 
        className={cn(
          "border-2 border-dashed rounded-[32px] p-12 transition-all cursor-pointer flex flex-col items-center justify-center gap-5 text-center shadow-inner bg-[#050507]/20",
          isDragActive ? "border-emerald-500 bg-emerald-500/5 shadow-[0_0_30px_rgba(16,185,129,0.05)]" : "border-white/5 hover:border-white/10 hover:bg-white/5"
        )}
      >
        <input {...getInputProps()} />
        <div className="w-16 h-16 bg-emerald-500/10 rounded-3xl flex items-center justify-center text-emerald-400 border border-emerald-500/20">
          <Upload size={28} />
        </div>
        <div className="space-y-1">
          <p className="text-xl font-bold text-white tracking-tight">{existingNoteId ? "Expand Notebook" : "Import Note Batch"}</p>
          <p className="text-xs text-slate-500">Auto-Optimized WEBP conversion (Limit {MAX_BATCH})</p>
        </div>
      </div>

      <AnimatePresence>
        {uploading && (
          <motion.div 
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="p-6 bg-white/5 border border-white/5 rounded-3xl space-y-4"
          >
            <div className="flex justify-between items-center text-[10px] font-black uppercase tracking-widest">
                <span className="text-emerald-400">
                    {processingStatus.step === 'optimizing' ? 'Smart Compression' : 'Syncing with Vault'}
                </span>
                <span className="text-white/40">
                    {processingStatus.step === 'optimizing' 
                        ? `${processingStatus.current}/${processingStatus.total} Rendered`
                        : 'Writing Database...'}
                </span>
            </div>
            <div className="w-full h-1.5 bg-black/40 rounded-full overflow-hidden">
                <motion.div 
                    initial={{ width: 0 }}
                    animate={{ 
                        width: processingStatus.step === 'optimizing' 
                            ? `${(processingStatus.current / processingStatus.total) * 100}%`
                            : '100%'
                    }}
                    className={cn(
                        "h-full transition-all duration-500",
                        processingStatus.step === 'optimizing' ? "bg-emerald-500" : "bg-indigo-500"
                    )}
                />
            </div>
            <p className="text-[9px] text-white/20 text-center uppercase tracking-widest">
                Optimizing handwritten clarity • Converting to .WEBP
            </p>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {error && (
          <motion.div 
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="bg-red-500/10 border border-red-500/20 text-red-500 px-6 py-4 rounded-2xl flex items-center gap-4 text-[10px] font-bold uppercase tracking-widest"
          >
            <AlertCircle size={16} />
            {error}
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {files.length > 0 && !uploading && (
          <motion.div 
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="grid grid-cols-5 gap-3"
          >
            {files.map((file, i) => (
              <div key={i} className="relative group aspect-[3/4] glass rounded-xl overflow-hidden border border-white/10 shadow-xl">
                <img 
                  src={URL.createObjectURL(file)} 
                  alt="preview" 
                  className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700"
                />
                <button 
                  onClick={(e) => { e.stopPropagation(); removeFile(i); }}
                  className="absolute top-1.5 right-1.5 p-1 bg-black/60 hover:bg-red-500 rounded-lg text-white backdrop-blur-md opacity-0 group-hover:opacity-100 transition-all"
                >
                  <X size={12} />
                </button>
              </div>
            ))}
          </motion.div>
        )}
      </AnimatePresence>

      <button
        onClick={handleUpload}
        disabled={uploading || files.length === 0 || (!existingNoteId && (!meta.subject || !meta.chapter))}
        className={cn(
          "w-full py-4 rounded-2xl font-bold flex items-center justify-center gap-2 transition-all shadow-xl",
          success ? "bg-green-500 text-white" : "bg-emerald-500 text-black hover:neon-glow hover:scale-[1.01] disabled:opacity-30 disabled:scale-100"
        )}
      >
        {uploading ? (
          <div className="flex items-center gap-3">
            <div className="w-5 h-5 border-2 border-black/20 border-t-black rounded-full animate-spin" />
            <span className="text-[10px] font-black uppercase tracking-widest">
                {processingStatus.step === 'optimizing' ? 'Converting to WEBP...' : 'Publishing Note...'}
            </span>
          </div>
        ) : success ? (
          <><Check size={20} className="stroke-[3]" /> Archive Updated!</>
        ) : (
          <span className="text-[10px] font-black uppercase tracking-[0.2em]">{existingNoteId ? "Finalize Batch" : "Build Collection"}</span>
        )}
      </button>
    </div>
  );
}

