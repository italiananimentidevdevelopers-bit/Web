import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth/next";
import { authOptions } from "../../auth/[...nextauth]/route";
import bcrypt from "bcryptjs";

export async function PUT(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions);
  
  if (!session || ((session.user as any).role !== "PROFESOR" && (session.user as any).role !== "ADMIN")) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  try {
    const { id } = await params;
    const body = await req.json();
    const { name, phone, isPresential, courseIds, password } = body;

    const dataToUpdate: any = {};
    if (name !== undefined) dataToUpdate.name = name;
    if (phone !== undefined) dataToUpdate.phone = phone || null;
    if (isPresential !== undefined) dataToUpdate.isPresential = isPresential;
    
    if (password) {
      dataToUpdate.password = await bcrypt.hash(password, 10);
    }

    if (courseIds && Array.isArray(courseIds)) {
      dataToUpdate.courses = {
        set: courseIds.map((courseId: string) => ({ id: courseId }))
      };
    }

    const updatedUser = await prisma.user.update({
      where: { id },
      data: dataToUpdate,
      include: {
        courses: true
      }
    });

    return NextResponse.json(updatedUser, { status: 200 });
  } catch (error) {
    console.error("Error al actualizar alumno:", error);
    return NextResponse.json({ error: "Error al actualizar el alumno" }, { status: 500 });
  }
}
