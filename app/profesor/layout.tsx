"use client";

import { useSession, signOut } from "next-auth/react";
import { useRouter, usePathname } from "next/navigation";
import Link from "next/link";
import { useEffect, useState } from "react";

const imgLogoV1 = "/assets/figma-logo-v1.svg";
const imgLogoV2 = "/assets/figma-logo-v2.svg";
const imgDotInactive = "/assets/figma-dot-inactive.svg";

export default function ProfesorLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { data: session, status } = useSession();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  useEffect(() => {
    if (status === "unauthenticated") {
      router.push("/login");
    } else if (status === "authenticated") {
      const role = (session.user as any).role;
      if (role !== "PROFESOR" && role !== "ADMIN") {
        // Redirigir a los alumnos al dashboard de estudiante
        router.push("/estudiante_test");
      }
    }
  }, [status, session, router]);

  if (status === "loading" || !session?.user) {
    return (
      <div className="flex justify-center items-center h-screen bg-secondary-100">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary-full"></div>
      </div>
    );
  }

  const user = session.user;
  const isCourseEditor = pathname?.startsWith("/profesor/cursos/") && pathname.split("/").length > 3;

  return (
    <div className="bg-secondary-100 min-h-screen flex flex-col md:flex-row gap-[10px] p-[10px] relative w-full text-secondary-full font-inter">
      {/* Mobile Top Navigation Header */}
      {!isCourseEditor && (
        <div className="md:hidden flex items-center justify-between bg-neutral-100 p-4 rounded-[10px] border border-secondary-200/20 shadow-sm w-full">
          <div className="flex items-center gap-3">
            <div className="h-[40px] w-[40px] relative overflow-clip shrink-0">
              <img alt="Logo" className="absolute inset-[51.7%_15.8%_24.31%_76.76%] block size-full" src={imgLogoV1} />
              <img alt="Logo" className="absolute inset-[16.06%_15.79%_15.85%_16.09%] block size-full" src={imgLogoV2} />
            </div>
            <span className="font-bold text-lg text-secondary-full">Panel Profesor</span>
          </div>
          <button
            onClick={() => setIsSidebarOpen(!isSidebarOpen)}
            className="p-2 text-secondary-full hover:bg-secondary-200/50 rounded-lg transition-colors cursor-pointer"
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
      )}

      {/* Left Sidebar Layout */}
      {!isCourseEditor && (
      <div
        className={`bg-neutral-100 flex flex-col gap-[15px] p-[20px] rounded-[10px] border border-secondary-200/20 shadow-sm shrink-0 w-full md:w-[321px] min-h-[400px] md:h-[calc(100vh-20px)] md:sticky md:top-[10px] transition-all duration-300 ${
          isSidebarOpen ? "block" : "hidden md:flex"
        }`}
      >
        <div className="hidden md:flex gap-[10px] items-end shrink-0">
          <div className="h-[59.54px] w-[59.53px] overflow-clip relative shrink-0">
            <img alt="Logo" className="absolute inset-[51.7%_15.8%_24.31%_76.76%] block max-w-none size-full" src={imgLogoV1} />
            <img alt="Logo" className="absolute inset-[16.06%_15.79%_15.85%_16.09%] block max-w-none size-full" src={imgLogoV2} />
          </div>
          <p className="font-bold text-[26px] leading-[39px] text-secondary-full whitespace-nowrap">
            ItalianaiMenti
          </p>
        </div>

        <div className="hidden md:block bg-secondary-200 h-px w-full" />

        <div className="flex flex-col gap-4 w-full mt-2 overflow-y-auto max-h-[calc(100vh-280px)] md:pr-1">
          <Link href="/profesor" className="flex gap-[10px] items-center p-[10px] w-full rounded-lg hover:bg-secondary-100/60 transition-colors">
            <img alt="Dot" className="shrink-0 size-[10px]" src={imgDotInactive} />
            <span className="font-normal text-[16px] leading-[24px] text-secondary-full">Inicio</span>
          </Link>
          <Link href="/profesor/cursos" className="flex gap-[10px] items-center p-[10px] w-full rounded-lg hover:bg-secondary-100/60 transition-colors">
            <img alt="Dot" className="shrink-0 size-[10px]" src={imgDotInactive} />
            <span className="font-normal text-[16px] leading-[24px] text-secondary-full">Cursos</span>
          </Link>
          <Link href="/profesor/alumnos" className="flex gap-[10px] items-center p-[10px] w-full rounded-lg hover:bg-secondary-100/60 transition-colors">
            <img alt="Dot" className="shrink-0 size-[10px]" src={imgDotInactive} />
            <span className="font-normal text-[16px] leading-[24px] text-secondary-full">Alumnos</span>
          </Link>
          <Link href="/profesor/pagos" className="flex gap-[10px] items-center p-[10px] w-full rounded-lg hover:bg-secondary-100/60 transition-colors">
            <img alt="Dot" className="shrink-0 size-[10px]" src={imgDotInactive} />
            <span className="font-normal text-[16px] leading-[24px] text-secondary-full">Pagos</span>
          </Link>
        </div>

        <div className="mt-auto border-t border-secondary-200/60 pt-4 flex flex-col gap-3">
          <div className="flex items-center gap-3">
            <div className="size-10 bg-secondary-200 rounded-full flex items-center justify-center font-bold text-secondary-full text-lg shrink-0 shadow-sm border border-secondary-300/30">
              {user.name?.[0]?.toUpperCase() || user.email?.[0]?.toUpperCase() || 'P'}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold text-secondary-full truncate">
                {user.name || 'Profesor'}
              </p>
              <p className="text-xs text-neutral-500 truncate">
                {user.email}
              </p>
              <p className="text-[10px] uppercase font-bold text-primary-full mt-0.5 tracking-wider">
                {(user as any).role || 'PROFESOR'}
              </p>
            </div>
          </div>
          <button
            onClick={() => signOut({ callbackUrl: "/" })}
            className="w-full bg-primary-full hover:bg-opacity-95 text-white py-2 px-4 rounded-xl font-semibold text-sm transition-colors shadow-sm cursor-pointer text-center"
          >
            Cerrar Sesión
          </button>
        </div>
        </div>
      )}

      {/* Main Content */}
      <div
        className={
          isCourseEditor
            ? "flex-1 flex flex-col min-w-0"
            : "bg-neutral-100 flex-1 flex flex-col gap-[20px] p-[24px] md:p-[40px] rounded-[10px] border border-secondary-200/20 shadow-sm min-w-0 min-h-[500px]"
        }
      >
        {children}
      </div>
    </div>
  );
}
