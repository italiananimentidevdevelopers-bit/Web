"use client";

import { signOut, useSession } from "next-auth/react";
import { useEffect, useState, useRef } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import CourseSwitcher from "@/components/CourseSwitcher";
import ReaderControls, { useReaderPrefs } from "@/components/ReaderControls";

const ACTIVE_COURSE_KEY = "italianaimenti:activeCourseId";

const imgLogoV1 = "/assets/figma-logo-v1.svg";
const imgLogoV2 = "/assets/figma-logo-v2.svg";
const imgDotInactive = "/assets/figma-dot-inactive.svg";
const imgDotActive = "/assets/figma-dot-active.svg";

export default function EstudianteTestPage() {
  const router = useRouter();
  const { data: session, status } = useSession();
  const user = session?.user;
  
  // Dynamic Content States
  const [courses, setCourses] = useState<any[]>([]);
  const [activeCourse, setActiveCourse] = useState<any>(null);
  const [activeLesson, setActiveLesson] = useState<any>(null);
  const [activeSection, setActiveSection] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  // UI States
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isDesktopSidebarOpen, setIsDesktopSidebarOpen] = useState(true);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [activeFootnoteId, setActiveFootnoteId] = useState<string | null>(null);
  const reader = useReaderPrefs();
  // En modo lectura la barra lateral empieza colapsada; el alumno puede abrirla sin salir del modo.
  const [sidebarInReading, setSidebarInReading] = useState(false);
  const readerPrefs = {
    ...reader,
    toggleReadingMode: () => {
      setSidebarInReading(false);
      setIsSidebarOpen(false);
      reader.toggleReadingMode();
    },
  };
  const sidebarVisible = reader.readingMode ? sidebarInReading : isDesktopSidebarOpen;
  const immersive = reader.readingMode && !sidebarInReading;
  const toggleSidebar = () =>
    reader.readingMode ? setSidebarInReading(!sidebarInReading) : setIsDesktopSidebarOpen(!isDesktopSidebarOpen);

  // Audio Player States
  const audioRef = useRef<HTMLAudioElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  useEffect(() => {
    if (activeLesson) {
      setIsPlaying(false);
      setProgress(0);
      setCurrentTime(0);
      setDuration(0);
      if (audioRef.current) {
        audioRef.current.load();
      }
    }
  }, [activeLesson]);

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
      const dur = audioRef.current.duration;
      setCurrentTime(current);
      if (dur > 0) {
        setProgress((current / dur) * 100);
      }
    }
  };

  const handleLoadedMetadata = () => {
    if (audioRef.current) {
      setDuration(audioRef.current.duration);
    }
  };

  const handleProgressClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (audioRef.current && duration > 0) {
      const rect = e.currentTarget.getBoundingClientRect();
      const clickX = e.clientX - rect.left;
      const newProgress = (clickX / rect.width);
      audioRef.current.currentTime = newProgress * duration;
      setProgress(newProgress * 100);
    }
  };

  const formatTime = (time: number) => {
    if (isNaN(time)) return "0:00";
    const minutes = Math.floor(time / 60);
    const seconds = Math.floor(time % 60);
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  };

  // Vista previa para profesores/admin: /estudiante_test?preview=<courseId>
  const [previewId, setPreviewId] = useState<string | null>(null);

  const fetchCoursesList = async () => {
    try {
      const pid = new URLSearchParams(window.location.search).get("preview");
      setPreviewId(pid);

      let data: any[];
      if (pid) {
        // /api/courses/[id] ya exige rol PROFESOR o ADMIN
        const res = await fetch(`/api/courses/${pid}`);
        data = res.ok ? [await res.json()] : [];
      } else {
        const res = await fetch("/api/student/courses");
        const json = await res.json();
        data = Array.isArray(json) ? json : [];
      }
      setCourses(data);

      if (data.length > 0) {
        // Recuperar el último curso elegido; si ya no está asignado, usar el primero.
        const savedId = pid ?? window.localStorage.getItem(ACTIVE_COURSE_KEY);
        const initial = data.find((c: any) => c.id === savedId) ?? data[0];
        setActiveCourse(initial);
        setActiveLesson(initial.lessons?.[0] ?? null);
        setActiveSection(null); // Explicitly start at lesson overview
      }
    } catch (err) {
      console.error("Error fetching courses list:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (status === "unauthenticated") {
      router.push("/login");
    } else if (status === "authenticated" && user) {
      fetchCoursesList();
    }
  }, [status, user, router]);

  const handleLogout = async () => {
    await signOut({ redirect: false });
    router.push("/");
  };

  const triggerToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 3000);
  };

  const handleCourseChange = (course: any) => {
    setActiveCourse(course);
    setActiveLesson(course.lessons?.[0] ?? null);
    setActiveSection(null);
    setActiveFootnoteId(null);
    if (!previewId) window.localStorage.setItem(ACTIVE_COURSE_KEY, course.id);
  };

  const handleLessonSelect = (course: any, lesson: any) => {
    setActiveCourse(course);
    setActiveLesson(lesson);
    setActiveSection(null); // Show lesson overview
    // Don't auto close sidebar here, so they can see the expanded sections
  };

  const handleSectionSelect = (course: any, lesson: any, section: any) => {
    setActiveCourse(course);
    setActiveLesson(lesson);
    setActiveSection(section);
    setIsSidebarOpen(false); // Auto close sidebar on mobile
  };

  const parseInlineMarkdownToHTML = (text: string): string => {
    let html = text
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");

    // Bold & Italic: ***text***
    html = html.replace(/\*\*\*(.*?)\*\*\*/g, "<strong><em>$1</em></strong>");

    // Bold: **text**
    html = html.replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>");

    // Italic: *text* or _text_
    html = html.replace(/\*(.*?)\*/g, "<em>$1</em>");
    html = html.replace(/_(.*?)_/g, "<em>$1</em>");

    // Images: ![alt](url)
    html = html.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, `<img src="$2" alt="$1" class="max-w-full rounded-lg my-4 shadow-sm border border-secondary-200/20" />`);

    // Links: [text](url) (Negative lookbehind for ! is tricky, so just parse images first, then this won't match if we are careful, but since images become <img> tags, this regex won't match them anymore!)
    html = html.replace(/\[([^\]]+)\]\(([^)]+)\)/g, `<a href="$2" target="_blank" rel="noopener noreferrer" class="text-primary-full hover:underline font-medium">$1</a>`);

    // Interactive footnote link: [^1]
    html = html.replace(/\[\^([^\]]+)\]/g, `<sup class="footnote-ref cursor-pointer text-primary-full font-bold hover:underline" data-footnote-id="$1">[$1]</sup>`);

    // Handle single line breaks inside a paragraph block
    html = html.replace(/\n/g, "<br />");

    return html;
  };

  // Simple Markdown Parser to render markdown blocks to safe HTML nodes
  const parseMarkdown = (md: string): React.ReactNode[] => {
    if (!md) return [];

    const blocks = md.split(/\n\r?\n/);

    return blocks.map((block, idx) => {
      const trimmed = block.trim();
      if (!trimmed) return null;

      // Handle Code Block / Highlight Block
      if (trimmed.startsWith("```") && trimmed.endsWith("```")) {
        const codeContent = trimmed.substring(3, trimmed.length - 3).trim();
        return (
          <div
            key={idx}
            className="bg-secondary-200/20 border-l-4 border-primary-full p-4 rounded-r-lg font-medium text-[1em] text-secondary-full italic my-2"
          >
            {codeContent}
          </div>
        );
      }

      if (trimmed.startsWith("### ")) {
        return (
          <h3
            key={idx}
            className="font-black text-[1.75em] sm:text-[1.9em] md:text-[2.1em] leading-snug text-neutral-1000 tracking-tight mt-4"
            dangerouslySetInnerHTML={{ __html: parseInlineMarkdownToHTML(trimmed.replace("### ", "")) }}
          />
        );
      }

      if (trimmed.startsWith("## ")) {
        return (
          <h2
            key={idx}
            className="font-black text-[1.875em] sm:text-[2em] md:text-[2.2em] leading-snug text-neutral-1000 tracking-tight mt-4"
            dangerouslySetInnerHTML={{ __html: parseInlineMarkdownToHTML(trimmed.replace("## ", "")) }}
          />
        );
      }

      if (trimmed.startsWith("# ")) {
        return (
          <h1
            key={idx}
            className="font-black text-[2.5em] sm:text-[2.8em] md:text-[3.4em] leading-tight text-secondary-full tracking-tight"
            dangerouslySetInnerHTML={{ __html: parseInlineMarkdownToHTML(trimmed.replace("# ", "")) }}
          />
        );
      }

      if (trimmed === "---" || trimmed.startsWith("---")) {
        return <hr key={idx} className="border-t border-secondary-200/40 my-6" />;
      }

      return (
        <p
          key={idx}
          className="leading-relaxed"
          dangerouslySetInnerHTML={{ __html: parseInlineMarkdownToHTML(trimmed) }}
        />
      );
    }).filter(Boolean) as React.ReactNode[];
  };

  if (status === "loading" || !user) {
    return (
      <div className="flex justify-center items-center h-screen bg-secondary-100">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary-full"></div>
      </div>
    );
  }

  // Extract footnotes and concatenate section contents for the active lesson
  let cleanContent = "";
  const extractedFootnotes: Record<string, string> = {};
  if (activeSection) {
    const rawContent = activeSection.content || "";
    
    // 1. Extract block-style footnotes: [^id]: ... :[^id]
    const blockFootnoteRegex = /(?:^|\n)\[\^([^\]]+)\]:\s*([\s\S]*?)\s*:\[\^\1\]/g;
    cleanContent = rawContent.replace(blockFootnoteRegex, (_match: string, id: string, content: string) => {
      extractedFootnotes[id] = content.trim();
      return ""; // Remove from main text
    });

    // 2. Extract inline-style footnotes (fallback): [^id]: ... (until double newline)
    const inlineFootnoteRegex = /(?:^|\n)\[\^([^\]]+)\]:?\s*([\s\S]*?)(?=\n\s*\n|\n\[\^|$)/g;
    cleanContent = cleanContent.replace(inlineFootnoteRegex, (_match: string, id: string, content: string) => {
      if (!extractedFootnotes[id]) {
        extractedFootnotes[id] = content.trim();
      }
      return ""; // Remove from main text
    });
  }

  const handleContentClick = (e: React.MouseEvent) => {
    const target = e.target as HTMLElement;
    const footnoteId = target.getAttribute("data-footnote-id") || target.closest("[data-footnote-id]")?.getAttribute("data-footnote-id");
    if (footnoteId) {
      setActiveFootnoteId(footnoteId);
    }
  };

  return (
    <div
      className={`min-h-screen flex flex-col md:flex-row relative w-full text-secondary-full font-inter transition-[padding,gap] duration-300 ${
        immersive ? "bg-[#f7efdc] gap-0 p-0" : "bg-secondary-100 gap-[10px] p-[10px]"
      }`}
    >
      {/* Aviso de vista previa */}
      {previewId && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 bg-secondary-full text-white pl-4 pr-2 py-2 rounded-full shadow-2xl flex items-center gap-3 text-sm">
          <span className="size-2 rounded-full bg-primary-full animate-pulse" />
          <span className="font-semibold">Vista previa del alumno</span>
          <button
            onClick={() => window.close()}
            className="bg-white/10 hover:bg-white/20 rounded-full px-3 py-1 text-xs font-semibold transition cursor-pointer"
          >
            Cerrar
          </button>
        </div>
      )}

      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-5 right-5 z-50 bg-secondary-full text-white px-6 py-4 rounded-xl shadow-2xl flex items-center gap-3 border border-secondary-200/10 animate-slide-in">
          <span className="font-semibold text-sm">{toastMessage}</span>
          <button onClick={() => setToastMessage(null)} className="text-white/60 hover:text-white ml-2 text-xs">
            ✕
          </button>
        </div>
      )}

      {/* Mobile Top Navigation Header */}
      <div className={`${reader.readingMode ? "hidden" : "md:hidden flex"} items-center justify-between bg-neutral-100 p-4 rounded-[10px] border border-secondary-200/20 shadow-sm w-full`}>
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
          aria-label="Toggle menu"
        >
          {isSidebarOpen ? (
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          ) : (
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          )}
        </button>
      </div>

      {/* Left Sidebar Layout */}
      <div
        className={`bg-neutral-100 flex flex-col gap-[15px] p-[20px] rounded-[10px] border border-secondary-200/20 shadow-sm shrink-0 w-full min-h-[400px] md:h-[calc(100vh-20px)] md:sticky md:top-[10px] transition-all duration-300 ${
          reader.readingMode
            ? sidebarInReading ? "flex md:w-[321px]" : "hidden"
            : `${isSidebarOpen ? "block" : "hidden"} ${isDesktopSidebarOpen ? "md:flex md:w-[321px]" : "md:hidden"}`
        }`}
      >
        {/* Sidebar Brand Logo (Desktop) */}
        <div className="hidden md:flex gap-[10px] items-end shrink-0">
          <div className="h-[59.54px] w-[59.53px] overflow-clip relative shrink-0">
            <div className="absolute inset-[51.7%_15.8%_24.31%_76.76%]">
              <img alt="Logo Vector 1" className="absolute block inset-0 max-w-none size-full" src={imgLogoV1} />
            </div>
            <div className="absolute inset-[16.06%_15.79%_15.85%_16.09%]">
              <img alt="Logo Vector 2" className="absolute block inset-0 max-w-none size-full" src={imgLogoV2} />
            </div>
          </div>
          <p className="font-bold text-[26px] leading-[39px] text-secondary-full whitespace-nowrap">
            ItalianaiMenti
          </p>
        </div>

        {/* Separator line */}
        <div className="hidden md:block bg-secondary-200 h-px w-full" />

        {/* Selector de curso */}
        {!loading && courses.length > 0 && (
          <CourseSwitcher courses={courses} activeId={activeCourse?.id} onChange={handleCourseChange} />
        )}

        {/* Navegación del curso activo */}
        <div className="flex flex-col gap-4 w-full overflow-y-auto flex-1 min-h-0 md:pr-1">
          {/* Static Home Link */}
          <Link
            href="/"
            className="flex gap-[10px] items-center p-[10px] w-full rounded-lg hover:bg-secondary-100/60 transition-colors"
          >
            <div className="relative shrink-0 size-[10px]">
              <img alt="Dot Inactive" className="absolute block inset-0 max-w-none size-full" src={imgDotInactive} />
            </div>
            <span className="font-normal text-[16px] leading-[24px] text-secondary-full">
              Inicio
            </span>
          </Link>

          {loading ? (
            <div className="p-4 text-center text-xs text-neutral-400">
              Cargando cursos...
            </div>
          ) : activeCourse ? (
            [activeCourse].map((course) => (
              <div key={course.id} className="flex flex-col gap-1 w-full border-t border-secondary-200/40 pt-3">
                <p className="font-semibold text-[12px] leading-[18px] text-[#8aa2ba] px-[10px] uppercase tracking-wider mb-1">
                  Lecciones
                </p>
                {course.lessons && course.lessons.length > 0 ? (
                  course.lessons.map((les: any) => {
                    const isLessonActive = activeLesson?.id === les.id;
                    return (
                      <div key={les.id} className="flex flex-col gap-1">
                        <button
                          onClick={() => handleLessonSelect(course, les)}
                          className={`flex gap-[10px] items-center p-[10px] w-full rounded-lg text-left cursor-pointer transition-all duration-200 ${
                            isLessonActive && !activeSection
                              ? "bg-secondary-100/60 border border-secondary-200/20 font-semibold"
                              : "hover:bg-secondary-100/60 font-normal"
                          }`}
                        >
                          <div className="relative shrink-0 size-[10px]">
                            <img
                              alt={isLessonActive ? "Dot Active" : "Dot Inactive"}
                              className="absolute block inset-0 max-w-none size-full"
                              src={isLessonActive ? imgDotActive : imgDotInactive}
                            />
                          </div>
                          <span className={`text-[16px] leading-[24px] truncate w-full ${isLessonActive ? 'text-primary-full font-bold' : 'text-secondary-full'}`}>
                            {les.title}
                          </span>
                        </button>
                        
                        {/* Render Sections if this lesson is active or if we want them always visible. Let's make them always visible but indented */}
                        <div className="flex flex-col pl-6 mt-1 border-l-2 border-secondary-200/30 ml-[14px]">
                          {les.sections?.map((sec: any) => {
                            const isSecActive = activeSection?.id === sec.id;
                            return (
                              <button
                                key={sec.id}
                                onClick={() => handleSectionSelect(course, les, sec)}
                                className={`flex items-center px-3 py-2 w-full rounded-lg text-left cursor-pointer transition-all duration-200 text-sm ${
                                  isSecActive
                                    ? "bg-secondary-200/30 font-semibold text-secondary-full border-l-2 border-primary-full -ml-[2px]"
                                    : "text-neutral-500 hover:text-secondary-full hover:bg-secondary-100/40 border-l-2 border-transparent -ml-[2px]"
                                }`}
                              >
                                <span className="truncate w-full">{sec.title}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <p className="text-xs text-neutral-400 px-3 py-1 italic">Sin lecciones</p>
                )}
              </div>
            ))
          ) : (
            <div className="p-4 text-center text-xs text-neutral-400">
              No tienes cursos asignados.
            </div>
          )}
        </div>

        {/* User Session and Logout Widget (Elegant and integrated at the bottom) */}
        <div className="mt-auto border-t border-secondary-200/60 pt-4 flex flex-col gap-3">
          <div className="flex items-center gap-3">
            <div className="size-10 bg-secondary-200 rounded-full flex items-center justify-center font-bold text-secondary-full text-lg shrink-0 shadow-sm border border-secondary-300/30">
              {user.name?.[0]?.toUpperCase() || user.email?.[0]?.toUpperCase() || 'E'}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold text-secondary-full truncate">
                {user.name || 'Estudiante'}
              </p>
              <p className="text-xs text-neutral-500 truncate">
                {user.email}
              </p>
              <p className="text-[10px] uppercase font-bold text-primary-full mt-0.5 tracking-wider">
                {(user as any).role || 'ALUMNO'}
              </p>
            </div>
          </div>
          <button
            onClick={handleLogout}
            className="w-full bg-primary-full hover:bg-opacity-95 text-white py-2 px-4 rounded-xl font-semibold text-sm transition-colors shadow-sm cursor-pointer text-center"
          >
            Cerrar Sesión
          </button>
        </div>
      </div>

      {/* Right Main Content Layout */}
      <div
        className={`flex-1 flex flex-col gap-[20px] p-[24px] md:p-[40px] rounded-[10px] border shadow-sm min-w-0 min-h-[500px] relative transition-colors duration-500 ${
          reader.readingMode ? "reading-mode" : "bg-neutral-100 border-secondary-200/20"
        } ${immersive ? "rounded-none! border-0! shadow-none! min-h-screen" : ""
        }`}
      >
        
        {/* Barra superior fija: menú lateral + preferencias de lectura */}
        <div className="group/bar sticky top-[10px] md:top-[20px] z-20 flex items-center justify-between gap-3 -mt-2 md:-mt-5 pointer-events-none [&>*]:pointer-events-auto">
          <button
            onClick={toggleSidebar}
            className={`${
              !reader.readingMode
                ? "hidden md:flex"
                : sidebarInReading
                  ? "flex"
                  : "hidden md:flex opacity-0 group-has-[*:hover]/bar:opacity-100 focus-visible:opacity-100"
            } p-2 bg-white/90 backdrop-blur border border-secondary-200/60 rounded-xl shadow-sm text-secondary-400 hover:text-primary-full hover:bg-secondary-100 transition-colors cursor-pointer`}
            title={sidebarVisible ? "Ocultar menú" : "Mostrar menú"}
          >
            {sidebarVisible ? (
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 19l-7-7 7-7m8 14l-7-7 7-7" />
              </svg>
            ) : (
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            )}
          </button>
          {activeLesson && (
            <div className="ml-auto">
              <ReaderControls prefs={readerPrefs} />
            </div>
          )}
        </div>

        {loading ? (
          <div className="flex-1 flex flex-col justify-center items-center gap-4">
            <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-primary-full"></div>
            <p className="text-sm text-neutral-400">Cargando contenido...</p>
          </div>
        ) : activeLesson ? (
          <div
            className="flex flex-col gap-6 animate-fade-in pb-20 w-full mx-auto transition-[max-width] duration-300 ease-out [--reader-base:16px] sm:[--reader-base:18px]"
            style={{ maxWidth: reader.maxWidth, fontSize: `calc(var(--reader-base) * ${reader.scale})` }}
          >
            {/* Header Block: Title & Action Button */}
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-secondary-200/40 pb-6 w-full">
              <h1 className="font-black text-[40px] sm:text-[50px] md:text-[60px] leading-tight text-secondary-full tracking-tight">
                {activeLesson.title}
              </h1>
              
              {/* Temporarily disabled PDF download */}
              <button
                onClick={() => triggerToast("⚠️ La función de descargar PDF estará disponible próximamente.")}
                className="bg-secondary-200/50 border border-secondary-300/30 flex gap-2 items-center justify-center py-3 px-6 rounded-xl text-secondary-400 font-medium text-[16px] md:text-[18px] cursor-not-allowed self-start sm:self-auto opacity-60"
              >
                PDF (Próximamente)
              </button>
            </div>

            {/* Audio Player if available (Figma Design) */}
            {activeLesson.audioUrl && (
              <div className="flex flex-col md:flex-row gap-6 w-full mb-8 bg-white p-6 rounded-2xl shadow-sm border border-secondary-200/30">
                {/* Left Column: Image & Play Controls */}
                <div className="flex flex-col gap-4 w-full md:w-[350px] shrink-0">
                  {/* Cover Image Container */}
                  <div className="relative w-full aspect-square rounded-[8px] overflow-hidden shadow-sm">
                    <img 
                      src={activeCourse?.coverImage || "/assets/0842adaba6003557b1795d415fd38b2bdfd779ab.png"} 
                      alt={activeCourse?.title || "Cover"} 
                      className="absolute inset-0 w-full h-full object-cover" 
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black to-60% to-transparent opacity-80" />
                    <div className="absolute bottom-0 left-0 p-4 w-full flex flex-col gap-1">
                      <p className="font-['Inter'] font-medium text-[18px] text-[#f18f24]">
                        ItalianaPódcast
                      </p>
                      <p className="font-['Inter'] font-black text-[32px] text-white leading-[1.2]">
                        {activeLesson.title}
                      </p>
                    </div>
                  </div>
                  
                  {/* Play Controls */}
                  <div className="flex gap-4 items-center">
                    <button 
                      onClick={() => {
                        if (audioRef.current) {
                          audioRef.current.play();
                          setIsPlaying(true);
                        }
                      }}
                      className={`${!isPlaying ? 'bg-[#f18f24]' : 'bg-[#ced9e7]'} w-[60px] h-[60px] rounded-full flex items-center justify-center hover:opacity-90 transition-opacity shadow-md`}
                    >
                      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                        <path d="M8 5V19L19 12L8 5Z" fill={!isPlaying ? "white" : "#1f2f56"}/>
                      </svg>
                    </button>
                    <button 
                      onClick={() => {
                        if (audioRef.current) {
                          audioRef.current.pause();
                          setIsPlaying(false);
                        }
                      }}
                      className={`${isPlaying ? 'bg-[#f18f24]' : 'bg-[#ced9e7]'} w-[60px] h-[60px] rounded-full flex items-center justify-center hover:opacity-90 transition-opacity shadow-sm`}
                    >
                      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                        <rect x="6" y="5" width="4" height="14" fill={isPlaying ? "white" : "#1f2f56"}/>
                        <rect x="14" y="5" width="4" height="14" fill={isPlaying ? "white" : "#1f2f56"}/>
                      </svg>
                    </button>
                  </div>
                </div>

                {/* Right Column: Info & Progress */}
                <div className="flex flex-col justify-center flex-1 py-4 gap-4">
                  <div className="flex flex-col gap-1">
                    <p className="text-[#f18f24] font-['Inter'] font-normal text-[16px]">
                      Capitolo {activeLesson.order || 1}
                    </p>
                    <h2 className="font-['Inter'] font-black text-[32px] text-[#1f2f56]">
                      ItalianaPódcast
                    </h2>
                    <p className="text-[#1f2f56] font-['Inter'] font-normal text-[16px] leading-[24px]">
                      {activeLesson.description || activeCourse?.description || "Questo episodio esplora uno dei capitoli più complessi e meno conosciuti della storia italiana."}
                    </p>
                  </div>

                  {/* Progress Bar */}
                  <div className="mt-8 flex flex-col gap-2">
                    <div 
                      className="w-full h-[10px] bg-[#ced9e7] rounded-[42px] overflow-hidden cursor-pointer relative"
                      onClick={handleProgressClick}
                    >
                      <div 
                        className="absolute top-0 left-0 h-full bg-[#f18f24] transition-all duration-100 ease-linear"
                        style={{ width: `${progress}%` }}
                      />
                    </div>
                    <div className="flex justify-between text-xs text-secondary-300 font-medium">
                      <span>{formatTime(currentTime)}</span>
                      <span>{formatTime(duration)}</span>
                    </div>
                  </div>
                </div>
                
                <audio 
                  ref={audioRef} 
                  src={activeLesson.audioUrl} 
                  onTimeUpdate={handleTimeUpdate}
                  onLoadedMetadata={handleLoadedMetadata}
                  onEnded={() => setIsPlaying(false)}
                  className="hidden"
                />
              </div>
            )}

            {/* Lesson Description (Only on Lesson Overview) */}
            {activeLesson.description && !activeSection && (
              <div className="w-full animate-fade-in">
                <h2 className="font-medium text-[1.25em] sm:text-[1.33em] leading-snug text-neutral-700 tracking-tight italic border-l-4 border-primary-full pl-4 py-1">
                  {activeLesson.description}
                </h2>
              </div>
            )}

            {/* Text Section / Course Content */}
            <div className="flex flex-col gap-6 w-full text-neutral-1000 mt-2">
              
              {/* Active Section Title */}
              {activeSection && (
                <div className="border-l-4 border-primary-full pl-4 py-2 mt-4 bg-white/50 rounded-r-xl shadow-sm">
                  <h2 className="font-bold text-[1.5em] sm:text-[1.65em] leading-snug text-secondary-full tracking-tight">
                    {activeSection.title}
                  </h2>
                </div>
              )}

              {/* Course Content Paragraphs (Sections) */}
              <div 
                className="font-medium text-[1em] leading-relaxed text-neutral-800 flex flex-col gap-6 mt-2 relative"
                onClick={handleContentClick}
              >
                {activeSection ? (
                  parseMarkdown(cleanContent)
                ) : (
                  <div className="mt-4 flex flex-col gap-4">
                    <h3 className="font-bold text-[1.2em] text-secondary-full mb-2">Contenido de esta lección:</h3>
                    {activeLesson.sections && activeLesson.sections.length > 0 ? (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        {activeLesson.sections.map((sec: any, idx: number) => (
                          <button
                            key={sec.id}
                            onClick={() => handleSectionSelect(activeCourse, activeLesson, sec)}
                            className="bg-white border border-secondary-200/40 p-4 rounded-xl shadow-sm hover:shadow-md hover:border-primary-full transition-all text-left group flex items-start gap-3"
                          >
                            <div className="bg-secondary-100 text-secondary-full font-bold rounded-lg min-w-[32px] h-[32px] flex items-center justify-center shrink-0 group-hover:bg-primary-full group-hover:text-white transition-colors">
                              {idx + 1}
                            </div>
                            <span className="font-semibold text-[1.05em] text-neutral-800 group-hover:text-primary-full transition-colors mt-0.5">
                              {sec.title}
                            </span>
                          </button>
                        ))}
                      </div>
                    ) : (
                      <p className="italic text-neutral-400">Esta lección aún no tiene secciones de lectura.</p>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : (
          <div className="flex-1 flex flex-col justify-center items-center text-center p-8">
            <span className="text-4xl mb-3">📖</span>
            <p className="text-lg font-medium text-neutral-500">
              {courses.length === 0
                ? "No tienes cursos asignados aún"
                : activeCourse && !activeCourse.lessons?.length
                  ? `"${activeCourse.title}" aún no tiene lecciones publicadas`
                  : "Selecciona una lección del menú para comenzar"}
            </p>
          </div>
        )}
      </div>

      {/* Footnote Drawer */}
      <div 
        className={`fixed top-0 right-0 h-full w-full sm:w-[400px] bg-neutral-100 shadow-2xl z-[100] transform transition-transform duration-300 ease-in-out border-l border-secondary-200/50 flex flex-col ${
          activeFootnoteId && extractedFootnotes[activeFootnoteId] ? "translate-x-0" : "translate-x-full"
        }`}
      >
        <div className="p-6 border-b border-secondary-200/30 flex justify-between items-center bg-white shadow-sm">
          <h3 className="font-bold text-xl text-secondary-full">Referencia [{activeFootnoteId}]</h3>
          <button onClick={() => setActiveFootnoteId(null)} className="p-2 hover:bg-secondary-200/50 rounded-full transition-colors">
            <svg className="w-5 h-5 text-secondary-full" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        </div>
        <div className="p-6 flex-1 overflow-y-auto font-medium text-[16px] sm:text-[18px] leading-relaxed text-neutral-800 flex flex-col gap-4">
          {activeFootnoteId && extractedFootnotes[activeFootnoteId] 
            ? parseMarkdown(extractedFootnotes[activeFootnoteId]) 
            : null}
        </div>
      </div>
      
      {/* Overlay to close drawer */}
      {activeFootnoteId && extractedFootnotes[activeFootnoteId] && (
        <div className="fixed inset-0 bg-secondary-full/20 z-[90] backdrop-blur-sm transition-opacity" onClick={() => setActiveFootnoteId(null)} />
      )}

      {/* Styles for premium animations */}
      <style jsx global>{`
        @keyframes slideIn {
          from {
            transform: translateY(-20px);
            opacity: 0;
          }
          to {
            transform: translateY(0);
            opacity: 1;
          }
        }
        @keyframes fadeIn {
          from {
            opacity: 0;
            transform: translateY(5px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
        .animate-slide-in {
          animation: slideIn 0.3s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }
        .animate-fade-in {
          animation: fadeIn 0.4s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }
        /* Markdown formatting overrides to bypass CSS reset resets */
        strong {
          font-weight: 800 !important;
        }
        em {
          font-style: italic !important;
        }
        sup {
          font-size: 70% !important;
          vertical-align: super !important;
          line-height: 0 !important;
          margin-left: 1px;
        }
      `}</style>
    </div>
  );
}
