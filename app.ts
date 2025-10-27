import fs from 'node:fs'
import path from 'node:path'
import { openai } from '@ai-sdk/openai'
import { generateText } from 'ai'
import { Sandbox } from '@e2b/code-interpreter'
import 'dotenv/config'
import axios from 'axios'

// NocoDB configuration from env
const NOCODB_URL = process.env.NOCODB_BASE_URL
const NOCODB_API_TOKEN = process.env.NOCODB_API_TOKEN
const NOCODB_TABLE_ID = process.env.NOCODB_TABLE_ID

// Create output directory
const outputDir = path.join(process.cwd(), 'output')
if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true })
}

// User request
const userRequest = "Thống kê xuất ra hình matplotlib đẹp mắt, danh sách công ty và thành bảng cột, xem công ty nào có nhiều contact nhất. Từ nguồn bảng CONTACT"

async function downloadSandboxFiles(sandbox: Sandbox): Promise<string[]> {
    const workingDir = '/home/user'
    const downloadedFiles: string[] = []

    try {
        const files = await sandbox.files.list(workingDir)

        const userFiles = files.filter(file =>
            file.type !== 'dir' &&
            !file.name.startsWith('.') &&
            !file.name.includes('ijava')
        )

        if (userFiles && userFiles.length > 0) {
            console.log(`\n📥 Found ${userFiles.length} file(s):\n`)

            for (const file of userFiles) {
                try {
                    const filePath = `${workingDir}/${file.name}`
                    const content = await sandbox.files.read(filePath)
                    const outputPath = path.join(outputDir, file.name)

                    // Handle binary files (PNG, JPG)
                    if (file.name.endsWith('.png') || file.name.endsWith('.jpg') || file.name.endsWith('.jpeg')) {
                        if (typeof content === 'string') {
                            const firstCharCode = content.charCodeAt(0)
                            let fileData: Buffer

                            if (firstCharCode === 0xFFFD || firstCharCode === 0x89) {
                                fileData = Buffer.from(content, 'latin1')
                            } else {
                                const isBase64 = /^[A-Za-z0-9+/]+=*$/.test(content.substring(0, 100))
                                fileData = isBase64 ? Buffer.from(content, 'base64') : Buffer.from(content, 'latin1')
                            }
                            fs.writeFileSync(outputPath, fileData)
                            console.log(`   ✅ ${file.name} (${fileData.length} bytes)`)
                        } else if (Buffer.isBuffer(content)) {
                            fs.writeFileSync(outputPath, content)
                            console.log(`   ✅ ${file.name} (${(content as Buffer).length} bytes)`)
                        }
                    } else {
                        // Text files (CSV, JSON)
                        fs.writeFileSync(outputPath, content)
                        console.log(`   ✅ ${file.name}`)
                    }

                    downloadedFiles.push(outputPath)
                } catch (error: any) {
                    console.error(`   ❌ ${file.name}: ${error.message}`)
                }
            }
        }
    } catch (error) {
        console.log(`⚠️ Could not download files: ${error}`)
    }

    return downloadedFiles
}

async function main() {
    console.log('🚀 NocoDB AI Agent\n')
    console.log(`📝 Request: "${userRequest}"\n`)

    const sandbox = await Sandbox.create()
    console.log('✅ Sandbox created\n')

    // Fetch NocoDB data via OpenAPI
    console.log('📖 Fetching OpenAPI spec...')
    let apiEndpoints = ''
    try {
        const openApiContent = fs.readFileSync(path.join(process.cwd(), 'openapi.json'), 'utf-8')
        const openApi = JSON.parse(openApiContent)
        const relevantPath = '/api/v2/tables/{tableId}/records'
        if (openApi.paths && openApi.paths[relevantPath]) {
            apiEndpoints = JSON.stringify({ [relevantPath]: openApi.paths[relevantPath] }, null, 2)
        }
        console.log('✅ OpenAPI spec loaded\n')
    } catch (error: any) {
        console.log('⚠️ Could not load OpenAPI spec\n')
    }

    // Fetch table schema
    console.log('🔍 Fetching NocoDB table schema...')
    let tableSchema = ''
    try {
        const response = await axios.get(
            `${NOCODB_URL}/api/v2/meta/tables/${NOCODB_TABLE_ID}`,
            {
                headers: {
                    'xc-token': NOCODB_API_TOKEN,
                    'Content-Type': 'application/json'
                }
            }
        )

        const fields = response.data.columns || []
        const fieldsList = fields
            .filter((col: any) => !col.system)
            .map((col: any) => `- ${col.title} (${col.uidt})`)
            .join('\n')

        tableSchema = `Table Schema:\n${fieldsList}`
        console.log('✅ Schema fetched\n')
    } catch (error: any) {
        console.log('⚠️ Could not fetch schema\n')
        tableSchema = 'Table Schema: Unable to fetch'
    }

    // Install packages
    console.log('📦 Installing packages...')
    await sandbox.runCode(`
import subprocess, sys
for pkg in ['requests', 'pandas', 'matplotlib', 'seaborn']:
    subprocess.check_call([sys.executable, '-m', 'pip', 'install', '-q', pkg])
print("✅ Packages installed")
`)
    console.log('✅ Done\n')

    // Generate code with AI
    console.log('🧠 Generating Python code...')

    const systemPrompt = `You are a Python developer. Generate ONLY executable Python code.

TASK:
1. Fetch data from NocoDB API
2. Process and analyze the data
3. Create visualizations and save files (PNG, CSV, JSON)

NocoDB API Info:
- URL: ${NOCODB_URL}
- API Token: ${NOCODB_API_TOKEN}
- Table ID: ${NOCODB_TABLE_ID}

${apiEndpoints}

${tableSchema}

STRICT REQUIREMENTS:
- Write ONLY pure Python code - NO comments, NO notes, NO explanations
- Every line must be valid Python executable code
- If you need to include text, use it ONLY inside Python strings (for print statements)
- NEVER add explanatory text outside code blocks
- Wrap API calls in try-except blocks with proper error handling
- Use .raise_for_status() after requests.get()
- Return empty list if API fails, do NOT use exit() or sys.exit() - NEVER USE exit()
- Use if/else structure to handle missing data, do NOT use exit()
- Check if data is empty before processing with if statements
- Check if required columns exist before processing with if statements
- Use pandas for data processing with proper null checks
- Fill NaN values with empty strings or drop rows
- Use matplotlib/seaborn for charts, always check if data is not empty before plotting
- For PNG: plt.savefig('filename.png', dpi=100, bbox_inches='tight'), then plt.close()
- Print clear status messages using print()
- CRITICAL: Always try to generate output files even if some processing fails
- CRITICAL: End with a final print("DONE") statement
- Start code immediately with imports, no preamble`

    const { text: generatedCode } = await generateText({
        model: openai('gpt-4o'),
        system: systemPrompt,
        prompt: `User request: "${userRequest}"\n\nGenerate Python code to fulfill this request.`
    })

    // Clean code
    let cleanCode = generatedCode
        .replace(/```python\n?/g, '')
        .replace(/```\n?/g, '')
        .trim()

    console.log('\n📝 Generated Code:')
    console.log('─'.repeat(60))
    console.log(cleanCode)
    console.log('─'.repeat(60))
    console.log('\n▶️  Executing...\n')

    // Execute
    try {
        const result = await sandbox.runCode(cleanCode)
        if (result.error) {
            console.error('❌ Error:', result.error)
        } else {
            console.log(result.text)

            // Check if result has PNG data
            if (result.results && result.results[0] && result.results[0].png) {
                const pngData = result.results[0].png
                const imagePath = path.join(outputDir, 'chart.png')
                fs.writeFileSync(imagePath, Buffer.from(pngData, 'base64'))
                console.log(`\n✅ Image saved: chart.png`)
            }
        }

        // Download other files from sandbox
        await downloadSandboxFiles(sandbox)
        console.log(`\n✨ All files saved to: ${outputDir}`)
    } catch (error: any) {
        console.error('❌ Error:', error.message)
    }

    await sandbox.kill()
    console.log('\n✅ Done')
}

main().catch(console.error)
