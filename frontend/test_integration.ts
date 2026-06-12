const BASE_URL = "http://localhost:3000"

async function runTests() {
  console.log("Starting Next.js database integration checks...")

  try {
    // 1. Fetch Projects
    console.log("\n1. Fetching projects...")
    const projectsRes = await fetch(`${BASE_URL}/api/projects`)
    if (!projectsRes.ok) throw new Error(await projectsRes.text())
    const projects = await projectsRes.json() as any[]
    console.log(`Discovered ${projects.length} project(s).`)
    
    if (projects.length === 0) {
      console.log("No projects found. Seed the database first.")
      process.exit(1)
    }

    const project = projects[0]
    console.log(`Using Project: ${project.name} (ID: ${project.id})`)

    // 2. Trigger Readiness Run
    console.log(`\n2. Triggering assessment run for project ID: ${project.id}...`)
    const runRes = await fetch(`${BASE_URL}/api/projects/${project.id}/run`, {
      method: "POST"
    })
    if (!runRes.ok) throw new Error(await runRes.text())
    const runResult = await runRes.json() as any
    
    console.log("--- SUCCESS: Run Triggered & Calculated ---")
    console.log(`Run ID: ${runResult.id}`)
    console.log(`Overall Score: ${runResult.score}%`)
    console.log(`Overall Status: ${runResult.status}`)
    console.log(`Metrics: Coverage: ${runResult.schemaCoverage}%, Health: ${runResult.dataHealth}%, Freshness: ${runResult.freshness}%`)
    console.log(`Evaluated ${runResult.kpiResults.length} KPIs successfully.`)

    // 3. Fetch History Trend
    console.log(`\n3. Fetching run history trend for project ID: ${project.id}...`)
    const historyRes = await fetch(`${BASE_URL}/api/projects/${project.id}/runs`)
    if (!historyRes.ok) throw new Error(await historyRes.text())
    const history = await historyRes.json() as any[]
    
    console.log("--- SUCCESS: History Retrieved ---")
    console.log(`History contains ${history.length} runs.`)
    for (const pastRun of history) {
      console.log(`- [${new Date(pastRun.createdAt).toLocaleString()}] Score: ${pastRun.score}% | Status: ${pastRun.status}`)
    }

    // 4. Fetch Dashboard Summary
    console.log(`\n4. Fetching dashboard summary for project ID: ${project.id}...`)
    const dashRes = await fetch(`${BASE_URL}/api/projects/${project.id}/dashboard`)
    if (!dashRes.ok) throw new Error(await dashRes.text())
    const summary = await dashRes.json() as any
    console.log("--- SUCCESS: Dashboard Summary Retrieved ---")
    console.log(JSON.stringify(summary, null, 2))

    console.log("\nAll integration checks passed successfully! PostgreSQL + Prisma + Next.js + FastAPI are fully integrated.")
  } catch (error: any) {
    console.error("\nIntegration test FAILED:", error.message)
    process.exit(1)
  }
}

runTests()
