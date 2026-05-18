import React, { useState, useEffect, useRef } from 'react';
import { Swiper, SwiperSlide } from 'swiper/react';
import { Navigation, Pagination, Keyboard, Zoom, Virtual, EffectFade } from 'swiper/modules';
import { ChevronLeft, ChevronRight, Maximize2, Minimize2, X, Info, Moon, Sun, Monitor, Hash, Settings2, Sliders } from 'lucide-react';
import { Note, ReaderTheme } from '../../types';
import { usePages } from '../../hooks/useFirebase';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../../lib/utils';

// Import Swiper styles
import 'swiper/css';
import 'swiper/css/navigation';
import 'swiper/css/pagination';
import 'swiper/css/zoom';
import 'swiper/css/virtual';
import 'swiper/css/effect-fade';

interface PersonalReaderProps {
  note: Note;
  onClose: () => void;
}

export function PersonalReader({ note, onClose }: PersonalReaderProps) {
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showInfo, setShowInfo] = useState(false);
  const [focusMode, setFocusMode] = useState(false);
  const [theme, setTheme] = useState<ReaderTheme>(ReaderTheme.DARK);
  const [jumpValue, setJumpValue] = useState('');
  
  // Last page recovery
  const storageKey = `last_page_${note.id}`;
  const initialPage = parseInt(localStorage.getItem(storageKey) || '0', 10);
  const [activeIndex, setActiveIndex] = useState(initialPage);
  
  const { pages, loading } = usePages(note.id);
  const swiperRef = useRef<any>(null);

  useEffect(() => {
    if (pages.length > 0 && initialPage > 0 && swiperRef.current) {
        // Initial slide set handled by prop, but this ensures it's correct
    }
  }, [pages.length]);

  const handleSlideChange = (swiper: any) => {
    setActiveIndex(swiper.activeIndex);
    localStorage.setItem(storageKey, swiper.activeIndex.toString());
  };

  const jumpToPage = (index: number) => {
    if (swiperRef.current && index >= 0 && index < pages.length) {
        swiperRef.current.slideTo(index);
        setJumpValue('');
    }
  };

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen();
      setIsFullscreen(true);
    } else {
      document.exitFullscreen();
      setIsFullscreen(false);
    }
  };

  const toggleTheme = () => {
    setTheme(prev => prev === ReaderTheme.DARK ? ReaderTheme.PAPER : ReaderTheme.DARK);
  };

  if (loading) {
    return (
      <div className="fixed inset-0 z-50 bg-[#050507] flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="w-8 h-8 border-2 border-emerald-500/20 border-t-emerald-500 rounded-full animate-spin" />
          <p className="text-[10px] font-mono text-emerald-500/50 uppercase tracking-[0.3em]">Opening Vault...</p>
        </div>
      </div>
    );
  }

  const progressPercent = pages.length > 0 ? ((activeIndex + 1) / pages.length) * 100 : 0;

  return (
    <div className={cn(
        "fixed inset-0 z-50 flex flex-col transition-colors duration-500",
        theme === ReaderTheme.DARK ? "bg-[#050507]" : "bg-[#f4f1ea]"
    )}>
      {/* Reader Controls */}
      <AnimatePresence>
        {!focusMode && (
          <motion.div 
            initial={{ y: -100 }}
            animate={{ y: 0 }}
            exit={{ y: -100 }}
            className={cn(
                "h-16 flex items-center justify-between px-4 sm:px-6 z-20 border-b transition-colors",
                theme === ReaderTheme.DARK ? "bg-[#0a0c10]/80 backdrop-blur-xl border-white/5" : "bg-white/70 backdrop-blur-xl border-black/5"
            )}
          >
            <div className="flex items-center gap-3">
              <button 
                onClick={onClose}
                className={cn(
                    "p-2 rounded-xl transition-colors",
                    theme === ReaderTheme.DARK ? "hover:bg-white/5 text-slate-400 hover:text-white" : "hover:bg-black/5 text-slate-600 hover:text-black"
                )}
              >
                <X size={20} />
              </button>
              <div className="max-w-[120px] sm:max-w-none">
                <h2 className={cn("text-xs font-bold leading-tight truncate", theme === ReaderTheme.DARK ? "text-white" : "text-black")}>{note.chapter}</h2>
                <p className="text-[8px] text-emerald-500 font-mono uppercase tracking-widest truncate">{note.subject}</p>
              </div>
            </div>

            <div className="flex items-center gap-1 sm:gap-3">
                {/* Theme Toggle */}
                <button 
                    onClick={toggleTheme}
                    className={cn(
                        "p-2.5 rounded-xl transition-all border",
                        theme === ReaderTheme.DARK 
                            ? "bg-white/5 text-slate-400 border-white/5 hover:text-emerald-400" 
                            : "bg-black/5 text-slate-600 border-black/5 hover:text-emerald-600"
                    )}
                    title="Toggle Theme"
                >
                    {theme === ReaderTheme.DARK ? <Sun size={18} /> : <Moon size={18} />}
                </button>

                {/* Jump to Page */}
                <div className="hidden sm:flex items-center gap-2 bg-black/20 px-3 py-1.5 rounded-xl border border-white/5">
                    <Hash size={12} className="text-slate-500" />
                    <input 
                        type="text"
                        placeholder="Jump"
                        value={jumpValue}
                        onChange={(e) => setJumpValue(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && jumpToPage(parseInt(jumpValue) - 1)}
                        className="w-10 bg-transparent text-xs font-bold text-white outline-none placeholder:text-slate-600"
                    />
                </div>

                <div className="hidden md:flex items-center gap-2 bg-white/5 px-4 py-1.5 rounded-full border border-white/5">
                    <span className="text-[9px] font-mono text-emerald-500/50 uppercase tracking-widest">Progress</span>
                    <span className={cn("text-xs font-bold", theme === ReaderTheme.DARK ? "text-white" : "text-black")}>
                        {activeIndex + 1} <span className="opacity-20 mx-1">/</span> {pages.length}
                    </span>
                </div>
                
                <button 
                    onClick={() => setShowInfo(!showInfo)}
                    className={cn(
                        "p-2.5 rounded-xl transition-all border",
                        theme === ReaderTheme.DARK 
                            ? "bg-white/5 text-slate-400 border-white/5 hover:text-emerald-400" 
                            : "bg-black/5 text-slate-600 border-black/5 hover:text-emerald-600"
                    )}
                >
                    <Info size={18} />
                </button>
                <button 
                    onClick={toggleFullscreen}
                    className={cn(
                        "p-2.5 rounded-xl transition-all border",
                        theme === ReaderTheme.DARK 
                            ? "bg-white/5 text-slate-400 border-white/5 hover:text-emerald-400" 
                            : "bg-black/5 text-slate-600 border-black/5 hover:text-emerald-600"
                    )}
                >
                    {isFullscreen ? <Minimize2 size={18} /> : <Maximize2 size={18} />}
                </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div 
        className="flex-1 relative overflow-hidden flex items-center justify-center p-0 md:p-12 cursor-pointer"
        onClick={() => setFocusMode(!focusMode)}
      >
        <Swiper
          onSwiper={(swiper) => swiperRef.current = swiper}
          modules={[Navigation, Pagination, Keyboard, Zoom, Virtual, EffectFade]}
          initialSlide={initialPage}
          spaceBetween={10}
          slidesPerView={1}
          centeredSlides={true}
          resistance={true}
          resistanceRatio={0.85}
          touchRatio={1.2}
          navigation={{
            prevEl: '.prev-btn',
            nextEl: '.next-btn',
          }}
          keyboard={{ enabled: true }}
          zoom={{ maxRatio: 3, toggle: true }}
          virtual
          className="w-full h-full max-w-4xl"
          onSlideChange={handleSlideChange}
        >
          {pages.map((page, index) => (
            <SwiperSlide key={page.id} virtualIndex={index}>
                <div className="swiper-zoom-container flex items-center justify-center">
                    <motion.div 
                        layout
                        className={cn(
                            "relative w-full h-full sm:h-auto sm:aspect-[3/4] flex flex-col items-center justify-center overflow-hidden shadow-2xl transition-all",
                            theme === ReaderTheme.DARK ? "bg-black" : "bg-[#fdfdf7] rounded-lg sm:border sm:border-black/5"
                        )}
                    >
                        {/* Material Sheet Effect */}
                        {theme === ReaderTheme.PAPER && (
                            <>
                                <div className="absolute inset-x-0 top-0 h-4 bg-gradient-to-b from-black/5 to-transparent z-10" />
                                <div className="absolute inset-y-0 left-0 w-8 bg-gradient-to-r from-black/5 via-transparent to-transparent z-10" />
                                <div className="absolute inset-0 pointer-events-none opacity-[0.4] bg-[url('https://www.transparenttextures.com/patterns/felt.png')]" />
                            </>
                        )}
                        
                        <img 
                            src={page.url} 
                            alt={`Page ${index + 1}`} 
                            loading="lazy"
                            className={cn(
                                "max-h-full max-w-full object-contain",
                                theme === ReaderTheme.PAPER && "mix-blend-multiply brightness-[0.98] contrast-[1.02]"
                            )} 
                        />
                        
                        {/* Real-paper watermark */}
                        <div className={cn(
                            "absolute bottom-4 right-6 text-[8px] font-mono uppercase tracking-[0.4em] opacity-30 select-none",
                            theme === ReaderTheme.DARK ? "text-white" : "text-black"
                        )}>
                            ARCHIVE-ID {index + 1}
                        </div>

                        {/* Binding dots */}
                        {theme === ReaderTheme.PAPER && (
                            <div className="absolute left-2 inset-y-0 flex flex-col justify-around py-12 pointer-events-none opacity-20">
                                {[...Array(6)].map((_, i) => (
                                    <div key={i} className="w-1.5 h-1.5 bg-black rounded-full shadow-inner" />
                                ))}
                            </div>
                        )}
                    </motion.div>
                </div>
            </SwiperSlide>
          ))}
        </Swiper>

        {/* Custom Navigation Buttons (Desktop) */}
        {!focusMode && (
          <>
            <button className="prev-btn absolute left-12 top-1/2 -translate-y-1/2 p-5 bg-black/40 hover:bg-emerald-500 rounded-2xl text-white hover:text-black transition-all border border-white/10 hidden lg:flex z-30 shadow-2xl backdrop-blur-md">
                <ChevronLeft size={24} className="stroke-[3]" />
            </button>
            <button className="next-btn absolute right-12 top-1/2 -translate-y-1/2 p-5 bg-black/40 hover:bg-emerald-500 rounded-2xl text-white hover:text-black transition-all border border-white/10 hidden lg:flex z-30 shadow-2xl backdrop-blur-md">
                <ChevronRight size={24} className="stroke-[3]" />
            </button>
          </>
        )}
      </div>

      {/* Footer Controls (Page Scrubber) */}
      <AnimatePresence>
        {!focusMode && (
            <motion.div 
                initial={{ y: 100 }}
                animate={{ y: 0 }}
                exit={{ y: 100 }}
                className={cn(
                    "h-20 sm:h-24 px-6 sm:px-12 flex items-center gap-6 border-t z-20",
                    theme === ReaderTheme.DARK ? "bg-[#0a0c10]/90 backdrop-blur-2xl border-white/5" : "bg-white/90 backdrop-blur-2xl border-black/5"
                )}
            >
                <div className="flex-1 flex flex-col gap-2">
                    <div className="flex justify-between items-center text-[10px] font-bold tracking-widest uppercase">
                        <span className={theme === ReaderTheme.DARK ? "text-slate-500" : "text-slate-400"}>Scoping Repository</span>
                        <span className="text-emerald-500">{Math.round(progressPercent)}% Read</span>
                    </div>
                    <div className="relative h-2 bg-white/5 rounded-full overflow-hidden border border-white/5">
                        <motion.div 
                            className="absolute inset-y-0 left-0 bg-emerald-500 shadow-[0_0_15px_rgba(16,185,129,0.5)]"
                            initial={{ width: 0 }}
                            animate={{ width: `${progressPercent}%` }}
                        />
                        <input 
                            type="range"
                            min="0"
                            max={pages.length - 1}
                            value={activeIndex}
                            onChange={(e) => jumpToPage(parseInt(e.target.value))}
                            className="absolute inset-0 w-full opacity-0 cursor-pointer"
                        />
                    </div>
                </div>

                <div className="flex flex-col items-end">
                    <span className={cn("text-xl font-black italic tracking-tighter leading-none", theme === ReaderTheme.DARK ? "text-white" : "text-black")}>
                        {activeIndex + 1}
                    </span>
                    <span className="text-[8px] font-mono text-emerald-400 uppercase tracking-widest">Page Index</span>
                </div>
            </motion.div>
        )}
      </AnimatePresence>

      {/* Info Panel Overlay */}
      <AnimatePresence>
        {showInfo && (
            <motion.div 
                initial={{ opacity: 0, x: 300 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 300 }}
                className={cn(
                    "fixed top-0 sm:top-16 right-0 bottom-0 w-full sm:w-80 z-40 p-8 space-y-8 shadow-2xl border-l",
                    theme === ReaderTheme.DARK ? "bg-[#0a0c10]/95 backdrop-blur-2xl border-white/5" : "bg-white/95 backdrop-blur-2xl border-black/5"
                )}
            >
                <div className="flex justify-between items-center">
                    <h3 className={cn("text-xs uppercase tracking-widest font-bold", theme === ReaderTheme.DARK ? "text-white/40" : "text-black/40")}>Chapter Metadata</h3>
                    <button onClick={() => setShowInfo(false)} className="text-slate-500 hover:text-emerald-400"><X size={18} /></button>
                </div>

                <div className="space-y-4">
                    <div className={cn("p-4 rounded-2xl border", theme === ReaderTheme.DARK ? "bg-white/5 border-white/5" : "bg-black/5 border-black/5")}>
                        <p className="text-[10px] text-emerald-500 font-mono uppercase mb-1">Subject</p>
                        <p className={cn("font-bold text-sm", theme === ReaderTheme.DARK ? "text-white" : "text-black")}>{note.subject}</p>
                    </div>
                    <div className={cn("p-4 rounded-2xl border", theme === ReaderTheme.DARK ? "bg-white/5 border-white/5" : "bg-black/5 border-black/5")}>
                        <p className="text-[10px] text-emerald-500 font-mono uppercase mb-1">Chapter</p>
                        <p className={cn("font-bold text-sm", theme === ReaderTheme.DARK ? "text-white" : "text-black")}>{note.chapter}</p>
                    </div>
                    <div className={cn("p-4 rounded-2xl border", theme === ReaderTheme.DARK ? "bg-white/5 border-white/5" : "bg-black/5 border-black/5")}>
                        <p className="text-[10px] text-emerald-500 font-mono uppercase mb-1">Total Segments</p>
                        <p className={cn("font-bold text-sm", theme === ReaderTheme.DARK ? "text-white" : "text-black")}>{pages.length} Slides</p>
                    </div>
                </div>

                <div className={cn("pt-8 border-t", theme === ReaderTheme.DARK ? "border-white/5" : "border-black/5")}>
                    <p className="text-[10px] text-emerald-500 uppercase font-black tracking-widest mb-6">Reader Controls</p>
                    <div className="grid grid-cols-2 gap-3">
                        <button 
                            onClick={toggleFocusMode}
                            className={cn(
                                "flex flex-col items-center gap-2 p-4 rounded-xl border transition-all",
                                theme === ReaderTheme.DARK ? "bg-white/5 border-white/5 text-slate-400 hover:text-white" : "bg-black/5 border-black/5 text-slate-600 hover:text-black"
                            )}
                        >
                            <Monitor size={16} />
                            <span className="text-[9px] font-bold uppercase tracking-tighter">Focus Mode</span>
                        </button>
                        <button 
                            className={cn(
                                "flex flex-col items-center gap-2 p-4 rounded-xl border transition-all pointer-events-none opacity-40",
                                theme === ReaderTheme.DARK ? "bg-white/5 border-white/5 text-slate-400" : "bg-black/5 border-black/5 text-slate-600"
                            )}
                        >
                            <Settings2 size={16} />
                            <span className="text-[9px] font-bold uppercase tracking-tighter">Settings</span>
                        </button>
                    </div>
                </div>

                <div className="pt-8 space-y-3">
                    <p className="text-[10px] text-slate-500 uppercase tracking-tighter">Quick Tips</p>
                    <ul className="space-y-4">
                        <li className="flex gap-4">
                            <div className="w-5 h-5 rounded bg-emerald-500/10 flex items-center justify-center text-[10px] text-emerald-500 font-bold border border-emerald-500/20">1</div>
                            <p className="text-[11px] text-slate-500 leading-tight">Tap center to toggle Focus Mode for distraction-free reading.</p>
                        </li>
                        <li className="flex gap-4">
                            <div className="w-5 h-5 rounded bg-emerald-500/10 flex items-center justify-center text-[10px] text-emerald-500 font-bold border border-emerald-500/20">2</div>
                            <p className="text-[11px] text-slate-500 leading-tight">Double tap or pinch to zoom on diagrams and text.</p>
                        </li>
                    </ul>
                </div>
            </motion.div>
        )}
      </AnimatePresence>

      <style jsx global>{`
        .swiper-pagination-progressbar {
            background: rgba(255,255,255,0.05) !important;
            height: 2px !important;
        }
        .swiper-zoom-container {
            height: 100% !important;
            width: 100% !important;
        }
      `}</style>
    </div>
  );

  function toggleFocusMode() {
    setFocusMode(!focusMode);
    setShowInfo(false);
  }
}
