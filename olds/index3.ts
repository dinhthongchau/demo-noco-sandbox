import { Sandbox } from 'e2b'
import { writeFile } from 'fs/promises'
import { join } from 'path'
import 'dotenv/config'

const sbx = await Sandbox.create('openai-codex', {
    envs: {
        // You can get your API key from OpenAI Console.
        OPENAI_API_KEY: process.env.OPENAI_API_KEY || '<your api key>',
    },
})

// Print help for Codex
// const result = await sbx.commands.run('codex --help')
// console.log(result.stdout)

// Run a prompt with Codex
const result = await sbx.commands.run(
    `codex exec --skip-git-repo-check --dangerously-bypass-approvals-and-sandbox "Create a hello world index.html"`,
    { timeoutMs: 0 } // Codex can run for a long time, so we need to set the timeoutMs to 0.
)

console.log(result.stdout)

// Đọc file từ sandbox
console.log('\n--- Downloading file from sandbox ---')
const fileContent = await sbx.files.read('/home/user/index.html')
console.log('File content:', fileContent)

// Lưu file xuống máy local
const localPath = join(process.cwd(), 'output_index.html')
await writeFile(localPath, fileContent)
console.log(`\n✅ File saved to: ${localPath}`)

// Đóng sandbox
await sbx.kill()
console.log('Sandbox closed.')