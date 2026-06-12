import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";

export async function POST(req: Request) {
  try {
    const formData = await req.formData();
    const file = formData.get("file") as File;

    if (!file) {
      return NextResponse.json({ error: "No file uploaded" }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    
    // Resolve the workspace root (one folder up from Next.js application directory)
    const workspaceRoot = path.resolve(process.cwd(), "..");
    const uploadsDir = path.join(workspaceRoot, "uploads");

    if (!fs.existsSync(uploadsDir)) {
      fs.mkdirSync(uploadsDir, { recursive: true });
    }

    const safeFileName = file.name.replace(/[^a-zA-Z0-9.\-_]/g, "_");
    const filePath = path.join(uploadsDir, safeFileName);

    // Save the file contents
    fs.writeFileSync(filePath, buffer);

    // Format the absolute path with forward slashes for uvicorn engine parsing compatibility
    const absolutePath = filePath.replace(/\\/g, "/");

    return NextResponse.json({
      success: true,
      filePath: absolutePath,
      fileName: file.name
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
