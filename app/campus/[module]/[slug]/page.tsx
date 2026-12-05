"use client";
import { useEffect, useState } from "react";
import { useRouter, useParams } from "next/navigation";
import Link from "next/link";

// UI assets
const imgLogoV1 = "/assets/figma-logo-v1.svg";
const imgLogoV2 = "/assets/figma-logo-v2.svg";
const imgDotInactive = "/assets/figma-dot-inactive.svg";
const imgDotActive = "/assets/figma-dot-active.svg";

function parseInlineMarkdownToHTML(text: string): string {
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
  // Superscript for footnotes: ^1
  html = html.replace(/\^(\d+)/g, "<sup>$1</sup>");
  // Preserve line breaks
  html = html.replace(/\n/g, "<br />");
  return html;
}

function parseMarkdown(md: string): React.ReactNode[] {
  if (!md) return [];
  const blocks = md.split(/\n\r?\n/);
  return blocks.map((block, idx) => {
    const trimmed = block.trim();
    if (!trimmed) return null;
    if (trimmed.startsWith('```') && trimmed.endsWith('```')) {
      const codeContent = trimmed.substring(3, trimmed.length - 3).trim();
      return (
        <div key={idx} className="bg-secondary-200/20 border-l-4 border-primary-full p-4 rounded-r-lg font-medium text-[16px] sm:text-[18px] text-secondary-full italic my-2">
          {codeContent}
        </div>
      );
    }
    if (trimmed.startsWith('### ')) {
      return (
        <h3 key={idx} className="font-black text-[28px] sm:text-[34px] md:text-[38px] leading-snug md:leading-[57px] text-neutral-1000 tracking-tight mt-4" dangerouslySetInnerHTML={{ __html: parseInlineMarkdownToHTML(trimmed.replace('### ', '')) }} />
      );
    }
    if (trimmed.startsWith('## ')) {
      return (
        <h2 key={idx} className="font-black text-[30px] sm:text-[36px] md:text-[40px] leading-snug md:leading-[60px] text-neutral-1000 tracking-tight mt-4" dangerouslySetInnerHTML={{ __html: parseInlineMarkdownToHTML(trimmed.replace('## ', '')) }} />
      );
    }
    if (trimmed.startsWith('# ')) {
      return (
        <h1 key={idx} className="font-black text-[40px] sm:text-[50px] md:text-[68px] leading-tight md:leading-[102px] text-secondary-full tracking-tight" dangerouslySetInnerHTML={{ __html: parseInlineMarkdownToHTML(trimmed.replace('# ', '')) }} />
      );
    }
    if (trimmed === '---' || trimmed.startsWith('---')) {
      return <hr key={idx} className="border-t border-secondary-200/40 my-6" />;
    }
    return (
      <p key={idx} className="leading-relaxed" dangerouslySetInnerHTML={{ __html: parseInlineMarkdownToHTML(trimmed) }} />
    );
  }).filter(Boolean) as React.ReactNode[];
}

export default function LessonPage() {
  const router = useRouter();
  const params = useParams() as { module: string; slug: string };
  const { module, slug } = params;
  const [lesson, setLesson] = useState<any>(null);
  const [lessonsList, setLessonsList] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  // Fetch all lessons to map slug -> id
  useEffect(() => {
    const fetchLessons = async () => {
      try {
        const res = await fetch('/api/lessons');
        const data = await res.json();
        setLessonsList(data);
        const match = data.find((l: any) => l.slug === slug);
        if (match) {
          const detailRes = await fetch(`/api/lessons/${match.id}`);
          const detail = await detailRes.json();
          setLesson(detail);
        } else {
          // No match found; lesson will remain null and render not‑found UI
          setLesson(null);
        }
      } catch (e) {
        console.error('Error loading lesson', e);
      } finally {
        setLoading(false);
      }
    };
    fetchLessons();
  }, [module, slug]);

  // Group lessons for sidebar navigation
  const grouped = lessonsList.reduce<Record<string, any[]>>((acc, l) => {
    const mod = l.module || 'Otros';
    if (!acc[mod]) acc[mod] = [];
    acc[mod].push(l);
    return acc;
  }, {});

  const handleDownload = () => {
    if (lesson?.meta?.pdf) {
      const a = document.createElement('a');
      a.href = `/pdf/${lesson.meta.pdf}`;
      a.download = lesson.meta.pdf;
      a.click();
    }
  };

  if (loading) {
    return <div className="flex justify-center items-center h-screen">Loading...</div>;
  }

  if (!lesson) {
    return <div className="p-8">Lesson not found.</div>;
  }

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
        className={`bg-neutral-100 flex flex-col gap-[15px] p-[20px] rounded-[10px] border border-secondary-200/20 shadow-sm shrink-0 w-full md:w-[321px] min-h-[400px] md:h-[calc(100vh-20px)] md:sticky md:top-[10px] transition-all duration-300 ${isSidebarOpen ? "block" : "hidden md:flex"}`}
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
          <p className="font-bold text-[26px] leading-[39px] text-secondary-full whitespace-nowrap">ItalianaiMenti</p>
        </div>
        {/* Separator line */}
        <div className="hidden md:block bg-secondary-200 h-px w-full" />
        {/* Navigation */}
        <div className="flex flex-col gap-4 w-full mt-2 overflow-y-auto max-h-[calc(100vh-280px)] md:pr-1">
          <Link href="/" className="flex gap-[10px] items-center p-[10px] w-full rounded-lg hover:bg-secondary-100/60 transition-colors">
            <div className="relative shrink-0 size-[10px]"><img alt="Dot Inactive" className="absolute block inset-0 max-w-none size-full" src={imgDotInactive} /></div>
            <span className="font-normal text-[16px] leading-[24px] text-secondary-full">Inicio</span>
          </Link>
          <div className="flex flex-col gap-1 w-full border-t border-secondary-200/20 pt-3">
             <p className="font-semibold text-[12px] leading-[18px] text-[#8aa2ba] px-[10px] uppercase tracking-wider mb-1">Adicionales</p>
             <Link href="/campus/podcasts" className="flex gap-[10px] items-center p-[10px] w-full rounded-lg text-left cursor-pointer transition-all duration-200 hover:bg-secondary-100/60 font-normal">
                <div className="relative shrink-0 size-[10px]"><img alt="Dot Inactive" className="absolute block inset-0 max-w-none size-full" src={imgDotInactive} /></div>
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
                  className={`flex gap-[10px] items-center p-[10px] w-full rounded-lg text-left cursor-pointer transition-all duration-200 ${les.id === lesson?.meta?.id ? "bg-secondary-100/60 border border-secondary-200/20 font-semibold" : "hover:bg-secondary-100/60 font-normal"}`}
                >
                  <div className="relative shrink-0 size-[10px]">
                    <img alt={les.id === lesson?.meta?.id ? "Dot Active" : "Dot Inactive"} className="absolute block inset-0 max-w-none size-full" src={les.id === lesson?.meta?.id ? imgDotActive : imgDotInactive} />
                  </div>
                  <span className="text-[16px] leading-[24px] text-secondary-full truncate w-full">{les.title}</span>
                </Link>
              ))}
            </div>
          ))}
        </div>
      </div>

      {/* Right Main Content Layout */}
      <div className="bg-neutral-100 flex-1 flex flex-col gap-[20px] p-[24px] md:p-[40px] rounded-[10px] border border-secondary-200/20 shadow-sm min-w-0 min-h-[500px]">
        {loading ? (
          <div className="flex justify-center items-center h-screen">Loading...</div>
        ) : lesson ? (
          <>
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-secondary-200/40 pb-6 w-full">
              <h1 className="font-black text-[40px] sm:text-[50px] md:text-[68px] leading-tight md:leading-[102px] text-secondary-full tracking-tight">{lesson.meta.title}</h1>
              {lesson.meta.pdf && (
                <a href={`/pdf/${lesson.meta.pdf}`} download className="bg-primary-full hover:bg-opacity-90 active:scale-98 border border-primary-full flex gap-2 items-center justify-center py-3 px-6 rounded-xl text-white font-medium text-[16px] md:text-[18px] transition shadow-md cursor-pointer self-start sm:self-auto text-center no-underline">Descargar</a>
              )}
            </div>
            {lesson.meta.subheading && (
              <h2 className="font-black text-[28px] sm:text-[34px] md:text-[38px] leading-snug md:leading-[57px] text-neutral-1000 tracking-tight">{lesson.meta.subheading}</h2>
            )}
            {lesson.meta.quote && (
              <p className="font-medium text-[16px] sm:text-[18px] leading-relaxed text-secondary-full italic border-l-4 border-primary-full pl-4 py-1">{lesson.meta.quote}</p>
            )}
            <div className="font-medium text-[16px] sm:text-[18px] leading-relaxed text-neutral-800 flex flex-col gap-6 mt-2">{parseMarkdown(lesson.body)}</div>
          </>
        ) : (
          <div className="flex-1 flex flex-col justify-center items-center text-center p-8">
            <span className="text-4xl mb-3">📖</span>
            <p className="text-lg font-medium text-neutral-500">Lección no encontrada.</p>
          </div>
        )}
      </div>

      {/* Styles for premium animations */}
      <style jsx global>{`
      @keyframes slideIn { from { transform: translateY(-20px); opacity: 0; } to { transform: translateY(0); opacity: 1; } }
      @keyframes fadeIn { from { opacity: 0; transform: translateY(5px); } to { opacity: 1; transform: translateY(0); } }
      .animate-slide-in { animation: slideIn 0.3s cubic-bezier(0.16, 1, 0.3, 1) forwards; }
      .animate-fade-in { animation: fadeIn 0.4s cubic-bezier(0.16, 1, 0.3, 1) forwards; }
      strong { font-weight: 800 !important; }
      em { font-style: italic !important; }
      sup { font-size: 70% !important; vertical-align: super !important; line-height: 0 !important; margin-left: 1px; }
    `}</style>
    </div>
  );



}

// Optional global styles for animations

