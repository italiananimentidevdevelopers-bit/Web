"use client";
import React, { useEffect, useState, useRef } from 'react';
import Link from 'next/link';

// UI assets from layout
const imgLogoV1 = "/assets/figma-logo-v1.svg";
const imgLogoV2 = "/assets/figma-logo-v2.svg";
const imgDotInactive = "/assets/figma-dot-inactive.svg";
const imgDotActive = "/assets/figma-dot-active.svg";

export default function PodcastsPage() {
  const [podcasts, setPodcasts] = useState<any[]>([]);
  const [lessonsList, setLessonsList] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const audioRef = useRef<HTMLAudioElement>(null);

  const togglePlay = () => {
    if (audioRef.current) {
      if (isPlaying) {
        audioRef.current.pause();
      } else {
        audioRef.current.play();
      }
      setIsPlaying(!isPlaying);
    }
  };

  const handleTimeUpdate = () => {
    if (audioRef.current) {
      const current = audioRef.current.currentTime;
      const duration = audioRef.current.duration;
      if (duration > 0) {
        setProgress((current / duration) * 100);
      }
    }
  };

  const handleSeek = (e: React.MouseEvent<HTMLDivElement>) => {
    if (audioRef.current) {
      const rect = e.currentTarget.getBoundingClientRect();
      const clickX = e.clientX - rect.left;
      const newProgress = clickX / rect.width;
      audioRef.current.currentTime = newProgress * audioRef.current.duration;
      setProgress(newProgress * 100);
    }
  };

  const handleEnded = () => {
    setIsPlaying(false);
    setProgress(0);
  };

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [podcastsRes, lessonsRes] = await Promise.all([
          fetch('/api/podcasts').catch(() => null), // If there's no API, we'll import JSON directly
          fetch('/api/lessons').catch(() => null)
        ]);
        
        // We can just load the JSON directly here or via an API
        // For now let's just use an import if the API fails
        if (lessonsRes && lessonsRes.ok) {
          const data = await lessonsRes.json();
          setLessonsList(data);
        }
        
        // Load podcasts directly since we're in a client component, 
        // normally we'd do this via an API, but let's fetch it from a public static or API
        const podData = await import('@/content/podcasts.json').then(m => m.default).catch(() => []);
        setPodcasts(podData);
      } catch (e) {
        console.error('Error fetching data', e);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  const grouped = lessonsList.reduce<Record<string, any[]>>((acc, l) => {
    const mod = l.module || 'Otros';
    if (!acc[mod]) acc[mod] = [];
    acc[mod].push(l);
    return acc;
  }, {});

  const featured = podcasts.find(p => p.isFeatured) || podcasts[0];
  const others = podcasts.filter(p => p.id !== featured?.id);

  return (
    <div className="bg-secondary-100 min-h-screen flex flex-col md:flex-row gap-[10px] p-[10px] relative w-full text-secondary-full font-inter">
      {/* Mobile Top Navigation Header */}
      <div className="md:hidden flex items-center justify-between bg-neutral-100 p-4 rounded-[10px] border border-secondary-200/20 shadow-sm w-full">
        <div className="flex items-center gap-3">
          <div className="h-[40px] w-[40px] relative overflow-clip shrink-0">
             <img alt="Logo Part 1" className="absolute inset-[51.7%_15.8%_24.31%_76.76%] block size-full" src={imgLogoV1} />
             <img alt="Logo Part 2" className="absolute inset-[16.06%_15.79%_15.85%_16.09%] block size-full" src={imgLogoV2} />
          </div>
          <span className="font-bold text-lg text-secondary-full">ItalianaiMenti</span>
        </div>
        <button
          onClick={() => setIsSidebarOpen(!isSidebarOpen)}
          className="p-2 text-secondary-full hover:bg-secondary-200/50 rounded-lg transition-colors cursor-pointer"
        >
          {isSidebarOpen ? (
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
          ) : (
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" /></svg>
          )}
        </button>
      </div>

      {/* Left Sidebar Layout */}
      <div
        className={`bg-neutral-100 flex flex-col gap-[15px] p-[20px] rounded-[10px] border border-secondary-200/20 shadow-sm shrink-0 w-full md:w-[321px] min-h-[400px] md:h-[calc(100vh-20px)] md:sticky md:top-[10px] transition-all duration-300 ${isSidebarOpen ? "block" : "hidden md:flex"}`}
      >
        <div className="hidden md:flex gap-[10px] items-end shrink-0">
          <div className="h-[59.54px] w-[59.53px] overflow-clip relative shrink-0">
            <div className="absolute inset-[51.7%_15.8%_24.31%_76.76%]"><img alt="Logo Vector 1" className="absolute block inset-0 max-w-none size-full" src={imgLogoV1} /></div>
            <div className="absolute inset-[16.06%_15.79%_15.85%_16.09%]"><img alt="Logo Vector 2" className="absolute block inset-0 max-w-none size-full" src={imgLogoV2} /></div>
          </div>
          <p className="font-bold text-[26px] leading-[39px] text-secondary-full whitespace-nowrap">ItalianaiMenti</p>
        </div>
        <div className="hidden md:block bg-secondary-200 h-px w-full" />
        <div className="flex flex-col gap-4 w-full mt-2 overflow-y-auto max-h-[calc(100vh-280px)] md:pr-1">
          <Link href="/" className="flex gap-[10px] items-center p-[10px] w-full rounded-lg hover:bg-secondary-100/60 transition-colors">
            <div className="relative shrink-0 size-[10px]"><img alt="Dot Inactive" className="absolute block inset-0 max-w-none size-full" src={imgDotInactive} /></div>
            <span className="font-normal text-[16px] leading-[24px] text-secondary-full">Inicio</span>
          </Link>
          <div className="flex flex-col gap-1 w-full border-t border-secondary-200/20 pt-3">
             <p className="font-semibold text-[12px] leading-[18px] text-[#8aa2ba] px-[10px] uppercase tracking-wider mb-1">Adicionales</p>
             <Link href="/campus/podcasts" className="flex gap-[10px] items-center p-[10px] w-full rounded-lg text-left cursor-pointer transition-all duration-200 bg-secondary-100/60 border border-secondary-200/20 font-semibold">
                <div className="relative shrink-0 size-[10px]"><img alt="Dot Active" className="absolute block inset-0 max-w-none size-full" src={imgDotActive} /></div>
                <span className="text-[16px] leading-[24px] text-secondary-full truncate w-full">Pódcast</span>
             </Link>
          </div>
          {Object.entries(grouped).map(([modName, modLessons]) => (
            <div key={modName} className="flex flex-col gap-1 w-full border-t border-secondary-200/20 pt-3">
              <p className="font-semibold text-[12px] leading-[18px] text-[#8aa2ba] px-[10px] uppercase tracking-wider mb-1">{modName}</p>
              {modLessons.map((les) => (
                <Link
                  key={les.id}
                  href={`/campus/${les.module}/${les.slug}`}
                  className="flex gap-[10px] items-center p-[10px] w-full rounded-lg text-left cursor-pointer transition-all duration-200 hover:bg-secondary-100/60 font-normal"
                >
                  <div className="relative shrink-0 size-[10px]">
                    <img alt="Dot Inactive" className="absolute block inset-0 max-w-none size-full" src={imgDotInactive} />
                  </div>
                  <span className="text-[16px] leading-[24px] text-secondary-full truncate w-full">{les.title}</span>
                </Link>
              ))}
            </div>
          ))}
        </div>
      </div>

      {/* Right Main Content Layout - Figma Match */}
      <div className="bg-neutral-100 flex-1 flex flex-col gap-[20px] p-[24px] md:p-[40px] rounded-[10px] border border-secondary-200/20 shadow-sm min-w-0 min-h-[500px]">
        {loading ? (
          <div className="flex justify-center items-center h-full">Cargando...</div>
        ) : (
          <div className="flex flex-col gap-10">
            {featured && (
              <div className="flex flex-col lg:flex-row gap-8">
                {/* Image */}
                <div className="relative w-full lg:w-[450px] aspect-square rounded-[8px] overflow-hidden shadow-md shrink-0 flex flex-col justify-end p-6">
                  <img src={featured.imageUrl} alt={featured.title} className="absolute inset-0 w-full h-full object-cover" />
                  <div className="absolute inset-0 bg-gradient-to-t from-black via-black/40 to-transparent" />
                  <div className="relative z-10 flex flex-col">
                     <p className="text-[#f18f24] font-medium text-[18px]">{featured.title}</p>
                     <h2 className="text-white font-black text-[32px] leading-[1.2] mt-1">{featured.subtitle}</h2>
                  </div>
                </div>

                {/* Details */}
                <div className="flex flex-col justify-center gap-6 max-w-lg">
                  <div className="flex flex-col gap-1">
                    <p className="text-[#f18f24] font-normal text-[16px]">Capitolo 1</p>
                    <h1 className="text-secondary-full font-black text-[32px] leading-tight">{featured.title}</h1>
                    <p className="text-secondary-full font-normal text-[16px] leading-[24px] mt-2">
                      {featured.description}
                    </p>
                  </div>

                  {/* Player Controls */}
                  <div className="flex flex-col gap-6">
                    <audio 
                      ref={audioRef} 
                      src={featured.audioUrl} 
                      onTimeUpdate={handleTimeUpdate}
                      onEnded={handleEnded}
                      className="hidden" 
                    />
                    <div className="flex items-center gap-4">
                      {isPlaying ? (
                        <button onClick={togglePlay} className="bg-secondary-200 text-secondary-full w-[58px] h-[58px] rounded-full flex items-center justify-center hover:bg-secondary-200/80 transition-colors">
                          <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg">
                            <rect x="6" y="5" width="4" height="14" rx="1" />
                            <rect x="14" y="5" width="4" height="14" rx="1" />
                          </svg>
                        </button>
                      ) : (
                        <button onClick={togglePlay} className="bg-[#f18f24] text-white w-[58px] h-[58px] rounded-full flex items-center justify-center hover:scale-105 transition-transform">
                          <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg">
                            <path d="M8 5V19L19 12L8 5Z" />
                          </svg>
                        </button>
                      )}
                    </div>
                    {/* Progress Bar */}
                    <div 
                      className="w-full bg-secondary-200 h-[10px] rounded-full overflow-hidden cursor-pointer relative"
                      onClick={handleSeek}
                    >
                      <div 
                        className="bg-[#f18f24] h-full absolute left-0 top-0 transition-all duration-100 ease-linear" 
                        style={{ width: `${progress}%` }}
                      ></div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* List */}
            <div className="flex flex-col w-full mt-6">
               <div className="grid grid-cols-[1fr_100px_80px] gap-6 px-4 py-2 border-b-2 border-[#d9d9d9]">
                  <span className="text-secondary-full text-[16px]">Capitolo</span>
                  <span className="text-secondary-full text-[16px]">Aggiunto</span>
                  <span className="text-secondary-full text-[16px]">Meteo</span>
               </div>
               <div className="flex flex-col">
                  {others.map((podcast) => (
                    <div key={podcast.id} className="grid grid-cols-[1fr_100px_80px] gap-6 items-center py-4 border-b border-secondary-200/20 hover:bg-neutral-50 transition-colors px-4">
                       <div className="flex gap-6 items-center">
                          <div className="w-[87px] h-[87px] shrink-0 rounded-md overflow-hidden bg-secondary-200">
                             <img src={podcast.imageUrl} alt={podcast.subtitle} className="w-full h-full object-cover" />
                          </div>
                          <div className="flex flex-col">
                             <h3 className="text-secondary-full font-bold text-[22px]">{podcast.title}</h3>
                             <p className="text-secondary-full font-normal text-[12px] line-clamp-2 max-w-xl leading-tight mt-1">{podcast.description}</p>
                          </div>
                       </div>
                       <div className="text-black text-[14px]">
                          {podcast.date}
                       </div>
                       <div className="text-black text-[14px]">
                          {podcast.duration}
                       </div>
                    </div>
                  ))}
               </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
