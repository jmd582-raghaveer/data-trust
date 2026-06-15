import { NextResponse } from "next/server"

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    // Return success to allow the frontend client to toggle its LocalStorage override
    return NextResponse.json({ success: true, message: "Onboarding walkthrough skipped." })
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
