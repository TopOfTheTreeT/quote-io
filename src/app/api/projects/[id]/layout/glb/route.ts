import { readFile } from "node:fs/promises";
import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  const layout = await prisma.layoutRevision.findFirst({
    where: { projectId: id, isActive: true, status: "READY" },
  });
  if (!layout?.glbPath) return NextResponse.json({ error: "Layout GLB is not ready" }, { status: 404 });
  const bytes = await readFile(layout.glbPath);
  return new NextResponse(bytes, {
    headers: {
      "Content-Type": "model/gltf-binary",
      "Content-Disposition": `inline; filename="layout-r${layout.revision}.glb"`,
    },
  });
}
