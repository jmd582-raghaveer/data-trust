import type { Metadata } from "next"
import { Inter } from "next/font/google"
import "./globals.css"
import { ProjectProvider } from "@/context/ProjectContext"
import AppLayoutWrapper from "@/components/layout/AppLayoutWrapper"

const inter = Inter({ subsets: ["latin"] })

export const metadata: Metadata = {
  title: "DataTrust | Data Readiness Platform",
  description: "Assess database schemas, define business KPIs, and audit data health confidence.",
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className={`${inter.className} h-full bg-[#F8F9FC] text-slate-800 flex overflow-hidden`}>
        <ProjectProvider>
          <AppLayoutWrapper>{children}</AppLayoutWrapper>
        </ProjectProvider>
      </body>
    </html>
  )
}
