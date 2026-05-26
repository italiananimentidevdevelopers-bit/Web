"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

const imgLogoV1 = "/assets/figma-logo-v1.svg";
const imgLogoV2 = "/assets/figma-logo-v2.svg";
const imgDotInactive = "/assets/figma-dot-inactive.svg";
const imgDotActive = "/assets/figma-dot-active.svg";

export default function EstudianteTestPage() {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  
  // Dynamic Content States
  const [lessons, setLessons] = useState<any[]>([]);
  const [activeLesson, setActiveLesson] = useState<any>(null);
  const [lessonLoading, setLessonLoading] = useState(false);

  // UI States
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const fetchLessonsList = async () => {
    try {
      const res = await fetch("/api/lessons");
      const data = await res.json();
      setLessons(data);

      if (data.length > 0) {
        await fetchLessonDetail(data[0].id);
      }
    } catch (err) {
      console.error("Error fetching lessons list:", err);
    }
  };

  const fetchLessonDetail = async (id: string) => {
    setLessonLoading(true);
    try {
      const res = await fetch(`/api/lessons/${id}`);
      const data = await res.json();
      setActiveLesson(data);
      setIsSidebarOpen(false); // Auto close sidebar on mobile when selecting a lesson
    } catch (err) {
      console.error("Error fetching lesson detail:", err);
    } finally {
      setLessonLoading(false);
    }
  };

  useEffect(() => {
    const netlifyIdentity = (window as any).netlifyIdentity;

    if (netlifyIdentity) {
      netlifyIdentity.init();
      const currentUser = netlifyIdentity.currentUser();

      if (!currentUser) {
        router.push("/login");
      } else {
        setUser(currentUser);
        fetchLessonsList();
      }
    } else {
      setTimeout(() => {
        const ni = (window as any).netlifyIdentity;
        if (ni && ni.currentUser()) {
          setUser(ni.currentUser());
          fetchLessonsList();
        } else {
          router.push("/login");
        }
      }, 1000);
    }

    setLoading(false);
  }, [router]);

  const handleLogout = () => {
    const netlifyIdentity = (window as any).netlifyIdentity;
    if (netlifyIdentity) {
      netlifyIdentity.logout();
      netlifyIdentity.on("logout", () => {
        router.push("/");
      });
    }
  };

  const triggerToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 3000);
  };

  const handleDownload = () => {
    triggerToast(`📥 Material de "${activeLesson?.meta?.title || 'lección'}" descargado con éxito.`);
  };

  // Group lessons by module
  const groupedLessons = lessons.reduce((acc: Record<string, any[]>, lesson) => {
    const mod = lesson.module || "Otros";
    if (!acc[mod]) {
      acc[mod] = [];
    }
    acc[mod].push(lesson);
    return acc;
  }, {});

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

    // Superscript for footnotes: ^1 or ^2
    html = html.replace(/\^(\d+)/g, "<sup>$1</sup>");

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
            className="bg-secondary-200/20 border-l-4 border-primary-full p-4 rounded-r-lg font-medium text-[16px] sm:text-[18px] text-secondary-full italic my-2"
          >
            {codeContent}
          </div>
        );
      }

      if (trimmed.startsWith("### ")) {
        return (
          <h3
            key={idx}
            className="font-black text-[28px] sm:text-[34px] md:text-[38px] leading-snug md:leading-[57px] text-neutral-1000 tracking-tight mt-4"
            dangerouslySetInnerHTML={{ __html: parseInlineMarkdownToHTML(trimmed.replace("### ", "")) }}
          />
        );
      }

      if (trimmed.startsWith("## ")) {
        return (
          <h2
            key={idx}
            className="font-black text-[30px] sm:text-[36px] md:text-[40px] leading-snug md:leading-[60px] text-neutral-1000 tracking-tight mt-4"
            dangerouslySetInnerHTML={{ __html: parseInlineMarkdownToHTML(trimmed.replace("## ", "")) }}
          />
        );
      }

      if (trimmed.startsWith("# ")) {
        return (
          <h1
            key={idx}
            className="font-black text-[40px] sm:text-[50px] md:text-[68px] leading-tight md:leading-[102px] text-secondary-full tracking-tight"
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

  if (loading || !user) {
    return (
      <div className="flex justify-center items-center h-screen bg-secondary-100">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary-full"></div>
      </div>
    );
  }

  return (
    <div className="bg-secondary-100 min-h-screen flex flex-col md:flex-row gap-[10px] p-[10px] relative w-full text-secondary-full font-inter">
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
        className={`bg-neutral-100 flex flex-col gap-[15px] p-[20px] rounded-[10px] border border-secondary-200/20 shadow-sm shrink-0 w-full md:w-[321px] min-h-[400px] md:h-[calc(100vh-20px)] md:sticky md:top-[10px] transition-all duration-300 ${
          isSidebarOpen ? "block" : "hidden md:flex"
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

        {/* Dynamic Navigation groups from Markdown */}
        <div className="flex flex-col gap-4 w-full mt-2 overflow-y-auto max-h-[calc(100vh-280px)] md:pr-1">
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

          {/* Grouped Dynamic Lessons */}
          {Object.keys(groupedLessons).length > 0 ? (
            Object.entries(groupedLessons).map(([moduleName, moduleLessons]) => (
              <div key={moduleName} className="flex flex-col gap-1 w-full border-t border-secondary-200/20 pt-3 first:border-0 first:pt-0">
                <p className="font-semibold text-[12px] leading-[18px] text-[#8aa2ba] px-[10px] uppercase tracking-wider mb-1">
                  {moduleName}
                </p>
                {moduleLessons.map((les) => {
                  const isActive = activeLesson?.meta?.id === les.id;
                  return (
                    <Link
                      key={les.id}
                      href={`/campus/${les.module}/${les.slug}`}
                      className={`flex gap-[10px] items-center p-[10px] w-full rounded-lg text-left cursor-pointer transition-all duration-200 ${
                        isActive
                          ? "bg-secondary-100/60 border border-secondary-200/20 font-semibold"
                          : "hover:bg-secondary-100/60 font-normal"
                      }`}
                    >
                      <div className="relative shrink-0 size-[10px]">
                        <img
                          alt={isActive ? "Dot Active" : "Dot Inactive"}
                          className="absolute block inset-0 max-w-none size-full"
                          src={isActive ? imgDotActive : imgDotInactive}
                        />
                      </div>
                      <span className="text-[16px] leading-[24px] text-secondary-full truncate w-full">
                        {les.title}
                      </span>
                    </Link>
                  );
                })}
              </div>
            ))
          ) : (
            <div className="p-4 text-center text-xs text-neutral-400">
              Cargando lecciones...
            </div>
          )}
        </div>

        {/* User Session and Logout Widget (Elegant and integrated at the bottom) */}
        <div className="mt-auto border-t border-secondary-200/60 pt-4 flex flex-col gap-3">
          <div className="flex items-center gap-3">
            <div className="size-10 bg-secondary-200 rounded-full flex items-center justify-center font-bold text-secondary-full text-lg shrink-0 shadow-sm border border-secondary-300/30">
              {user.user_metadata?.full_name?.[0]?.toUpperCase() || user.email?.[0]?.toUpperCase() || 'E'}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold text-secondary-full truncate">
                {user.user_metadata?.full_name || 'Estudiante'}
              </p>
              <p className="text-xs text-neutral-500 truncate">
                {user.email}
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
      <div className="bg-neutral-100 flex-1 flex flex-col gap-[20px] p-[24px] md:p-[40px] rounded-[10px] border border-secondary-200/20 shadow-sm min-w-0 min-h-[500px]">
        {lessonLoading ? (
          <div className="flex-1 flex flex-col justify-center items-center gap-4">
            <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-primary-full"></div>
            <p className="text-sm text-neutral-400">Cargando contenido...</p>
          </div>
        ) : activeLesson ? (
          <div className="flex flex-col gap-6 animate-fade-in">
            {/* Header Block: Title & Action Button */}
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-secondary-200/40 pb-6 w-full">
              <h1 className="font-black text-[40px] sm:text-[50px] md:text-[68px] leading-tight md:leading-[102px] text-secondary-full tracking-tight">
                {activeLesson.meta.sectionTitle || activeLesson.meta.title}
              </h1>
              {activeLesson.meta.pdf ? (
                <a
                  href={`/pdf/${activeLesson.meta.pdf}`}
                  download
                  onClick={handleDownload}
                  className="bg-primary-full hover:bg-opacity-90 active:scale-98 border border-primary-full flex gap-2 items-center justify-center py-3 px-6 rounded-xl text-white font-medium text-[16px] md:text-[18px] transition shadow-md cursor-pointer self-start sm:self-auto text-center no-underline"
                >
                  Descargar
                </a>
              ) : (
                <button
                  onClick={() => triggerToast("⚠️ No hay archivo PDF disponible para esta lección.")}
                  className="bg-secondary-200/50 border border-secondary-300/30 flex gap-2 items-center justify-center py-3 px-6 rounded-xl text-secondary-400 font-medium text-[16px] md:text-[18px] cursor-not-allowed self-start sm:self-auto opacity-60"
                  disabled
                >
                  No Disponible
                </button>
              )}
            </div>

            {/* Text Section / Course Content */}
            <div className="flex flex-col gap-6 w-full max-w-4xl text-neutral-1000 mt-2">
              {/* Main Subheading */}
              {activeLesson.meta.subheading && (
                <h2 className="font-black text-[28px] sm:text-[34px] md:text-[38px] leading-snug md:leading-[57px] text-neutral-1000 tracking-tight">
                  {activeLesson.meta.subheading}
                </h2>
              )}

              {/* Subheading Quote */}
              {activeLesson.meta.quote && (
                <p className="font-medium text-[16px] sm:text-[18px] leading-relaxed text-secondary-full italic border-l-4 border-primary-full pl-4 py-1">
                  {activeLesson.meta.quote}
                </p>
              )}

              {/* Course Content Paragraphs */}
              <div className="font-medium text-[16px] sm:text-[18px] leading-relaxed text-neutral-800 flex flex-col gap-6 mt-2">
                {parseMarkdown(activeLesson.body)}
              </div>
            </div>
          </div>
        ) : (
          <div className="flex-1 flex flex-col justify-center items-center text-center p-8">
            <span className="text-4xl mb-3">📖</span>
            <p className="text-lg font-medium text-neutral-500">Selecciona una lección del menú para comenzar</p>
          </div>
        )}
      </div>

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
