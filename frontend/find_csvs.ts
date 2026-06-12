import fs from "fs"
import path from "path"

function findFiles(dir: string, ext: string): string[] {
  let results: string[] = []
  const list = fs.readdirSync(dir)
  list.forEach(file => {
    const fullPath = path.join(dir, file)
    const stat = fs.statSync(fullPath)
    if (stat && stat.isDirectory()) {
      if (file !== "node_modules" && file !== ".next" && file !== ".git" && file !== ".venv") {
        results = results.concat(findFiles(fullPath, ext))
      }
    } else if (file.endsWith(ext)) {
      results.push(fullPath)
    }
  })
  return results
}

const csvs = findFiles("c:\\Users\\RaghaveeRS\\Desktop\\Projects\\New folder", ".csv")
console.log("CSV files found in workspace:", csvs)
