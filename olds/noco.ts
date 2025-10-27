// npm install ai @ai-sdk/openai @e2b/code-interpreter
import { openai } from '@ai-sdk/openai'
import { generateText } from 'ai'
import { Sandbox } from '@e2b/code-interpreter'
import 'dotenv/config'
import fs from 'fs'
import path from 'path'
import readline from 'readline'
import axios from 'axios'

// Parse command-line arguments
const args = process.argv.slice(2)
const promptFromArg = args[0] || ''
const askQuestionsFlag = args.includes('--ask') || args.includes('-a')

// NocoDB configuration from env
const NOCODB_URL = process.env.NOCODB_BASE_URL
const NOCODB_API_TOKEN = process.env.NOCODB_API_TOKEN
const NOCODB_BASE_ID = process.env.NOCODB_BASE_ID
const NOCODB_TABLE_ID = process.env.NOCODB_TABLE_ID

// Example request (customize this with your desired request)
const exampleRequest = "Thống kê xuất ra hình matlotlib đẹp mắt, danh sách công ty và thành bảng cột , xem công ty nào có nhiều contact nhất. Từ nguồn bảng CONTACT, cụ thể thông tin "

// Create readline interface for user input
const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
})

function askQuestion(question: string): Promise<string> {
    return new Promise((resolve) => {
        rl.question(question, (answer) => {
            resolve(answer)
        })
    })
}

async function main() {
    console.log('🚀 NocoDB AI Agent với E2B Sandbox\n')

    // Get user request from command-line argument, example request, or user input
    let userRequest = promptFromArg || exampleRequest

    if (!userRequest.trim()) {
        console.log('💡 Ví dụ yêu cầu:')
        console.log('   - "Liệt kê tất cả contacts và lưu thành CSV"')
        console.log('   - "Tìm contacts có email gmail và tạo báo cáo"')
        console.log('   - "Đếm số người theo công ty và vẽ biểu đồ"')
        console.log('   - "Export contacts làm ở Tech Solutions thành JSON"\n')

        // Get user request from terminal
        userRequest = await askQuestion('👤 Bạn muốn làm gì với NocoDB contacts? ')

        if (!userRequest.trim()) {
            console.log('❌ Không có yêu cầu nào. Thoát.')
            rl.close()
            return
        }
        console.log(`\n📝 Sử dụng yêu cầu từ terminal: "${userRequest}"\n`)
    } else if (promptFromArg) {
        console.log(`📝 Nhận yêu cầu từ command-line: "${userRequest}"\n`)
    } else {
        console.log(`📝 Sử dụng yêu cầu mặc định từ code: "${userRequest}"\n`)
    }

    // Step: Clarification phase - AI asks for more details if needed
    console.log('🤔 AI đang phân tích yêu cầu...\n')

    let conversationHistory: Array<{ role: 'user' | 'assistant', content: string }> = [
        { role: 'user', content: userRequest }
    ]

    const clarificationPrompt = `You are an AI assistant helping users interact with NocoDB.

Analyze the user's request and determine if you have enough information to proceed:

User request: "${userRequest}"

Available operations:
- List/view contacts (with optional filters)
- Create new contacts (need field values)
- Update existing contacts (need ID or search criteria + new values)
- Delete contacts (need ID or search criteria)
- Generate statistics/reports
- Create visualizations

If the request is CLEAR and you have enough information, respond with:
"CLEAR: [brief summary of what you'll do]"

If the request is UNCLEAR or missing important information, respond with:
"CLARIFY: [specific question to ask the user]"

Examples:
- "xóa contact" → CLARIFY: Bạn muốn xóa contact nào? Cần biết tên hoặc ID
- "tạo 10 contacts" → CLARIFY: Bạn muốn tạo contacts với dữ liệu như thế nào? Random hay cụ thể?
- "xóa Nguyễn Văn A" → CLEAR: Tìm và xóa contact có tên Nguyễn Văn A
- "liệt kê contacts" → CLEAR: Lấy tất cả contacts và hiển thị

Analyze and respond:`

    const clarificationResponse = await generateText({
        model: openai('gpt-4o-mini'),
        messages: [
            { role: 'system', content: clarificationPrompt },
            { role: 'user', content: userRequest }
        ]
    })

    const clarificationText = clarificationResponse.text.trim()

    if (clarificationText.startsWith('CLARIFY:') && askQuestionsFlag) {
        // AI needs more info - ask user only if --ask flag is set
        const question = clarificationText.replace('CLARIFY:', '').trim()
        console.log(`🤖 ${question}\n`)

        const additionalInfo = await askQuestion('👤 ')

        if (!additionalInfo.trim()) {
            console.log('❌ Không có thông tin bổ sung. Thoát.')
            rl.close()
            return
        }

        // Combine original request with additional info
        userRequest = `${userRequest}. ${additionalInfo}`
        conversationHistory.push(
            { role: 'assistant', content: question },
            { role: 'user', content: additionalInfo }
        )

        console.log('\n✅ Đã nhận thông tin bổ sung!\n')
    } else if (clarificationText.startsWith('CLARIFY:')) {
        // Request needs clarification but --ask flag not set, so continue anyway
        const question = clarificationText.replace('CLARIFY:', '').trim()
        console.log(`⚠️  Lưu ý: ${question}`)
        console.log('💡 Vì không có flag --ask, sẽ tiếp tục với yêu cầu hiện tại\n')
    } else {
        // Request is clear
        const summary = clarificationText.replace('CLEAR:', '').trim()
        console.log(`✅ Yêu cầu rõ ràng: ${summary}\n`)
    }

    rl.close()
    console.log('🤖 AI đang viết code...\n')

    // Create E2B Sandbox
    const sandbox = await Sandbox.create()
    console.log('✅ Sandbox created\n')

    // Step 1: Extract relevant API endpoints from OpenAPI spec (to save tokens)
    console.log('📖 Reading OpenAPI spec...')
    let apiEndpoints = ''
    try {
        const openApiContent = fs.readFileSync(path.join(process.cwd(), 'openapi.json'), 'utf-8')
        const openApi = JSON.parse(openApiContent)

        // Extract only table/record related endpoints
        const relevantPaths = [
            '/api/v2/tables/{tableId}/records',
            '/api/v2/tables/{tableId}/records/{recordId}'
        ]

        const extractedEndpoints: any = {}
        for (const path of relevantPaths) {
            if (openApi.paths && openApi.paths[path]) {
                extractedEndpoints[path] = openApi.paths[path]
            }
        }

        apiEndpoints = JSON.stringify(extractedEndpoints, null, 2)
        console.log('✅ Extracted relevant endpoints\n')
    } catch (error: any) {
        console.log('⚠️  Could not read openapi.json:', error.message)
        console.log('Using default endpoints...\n')
        apiEndpoints = 'Default endpoints will be used'
    }

    // Step 2: Fetch table schema from NocoDB
    console.log('🔍 Fetching table schema from NocoDB...')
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
            .filter((col: any) => !col.system) // Exclude system fields
            .map((col: any) => `- ${col.title} (${col.uidt})`)
            .join('\n')

        tableSchema = `Table Schema:\n${fieldsList}\n\nAll fields:\n${fields.map((col: any) => `- ${col.title} (${col.uidt}${col.system ? ' - system' : ''})`).join('\n')}`
        console.log('✅ Schema fetched\n')
    } catch (error: any) {
        console.log('⚠️  Could not fetch schema:', error.message)
        tableSchema = `Table Schema: Unable to fetch automatically. 
You can fetch the schema yourself in your code using:
GET ${NOCODB_URL}/api/v2/tables/${NOCODB_TABLE_ID}/records
to see the actual field names in the response, or query a few records first to understand the structure.`
    }

    // Step 3: Install base required packages
    console.log('📦 Installing base packages...')
    const installCode = `
import subprocess
import sys

# Install base required packages
packages = ['requests', 'pandas', 'matplotlib', 'seaborn']
for package in packages:
    subprocess.check_call([sys.executable, '-m', 'pip', 'install', '-q', package])

print("✅ Base packages installed")
`
    await sandbox.runCode(installCode)
    console.log('✅ Base packages installed\n')

    // Step 4: Use LLM to generate Python code based on user request
    console.log('🧠 Generating code with AI...')

    const systemPrompt = `You are an expert Python developer specializing in data manipulation and API integration.

Generate Python code to interact with NocoDB API based on user requests.

Available information:
- NocoDB URL: ${NOCODB_URL}
- API Token: ${NOCODB_API_TOKEN}
- Table ID: ${NOCODB_TABLE_ID}
- Base ID: ${NOCODB_BASE_ID}

OFFICIAL NocoDB API Endpoints (from OpenAPI spec):
${apiEndpoints}

Based on the OpenAPI spec above, here are the key points:
- GET /api/v2/tables/{tableId}/records - List all records
- POST /api/v2/tables/{tableId}/records - Create records (bulk)
- PATCH /api/v2/tables/{tableId}/records - Update records (bulk)
- DELETE /api/v2/tables/{tableId}/records - Delete records (bulk)

For bulk operations (CREATE, UPDATE, DELETE):
- Request body is an ARRAY of record objects
- Each record in array has the fields directly (not nested)
- For DELETE: send array like [{"Id": 1}, {"Id": 2}]
- For CREATE: send array like [{"First Name": "John", "Last Name": "Doe"}]
- For UPDATE: send array like [{"Id": 1, "First Name": "NewName"}]

${tableSchema}

CRITICAL - Response structure (verify from OpenAPI spec):
- Record ID field is "Id" (capital I)
- Use record["Id"] or record.get("Id") to access record ID
- List endpoint returns: {"list": [...], "pageInfo": {...}}

Instructions:
1. If you need additional packages (faker, openpyxl, plotly, etc), install them FIRST:
   Example:
   import subprocess
   import sys
   subprocess.check_call([sys.executable, '-m', 'pip', 'install', '-q', 'faker'])

2. Use requests library for API calls matching the spec exactly
3. Use pandas for data manipulation
4. Use matplotlib/seaborn for visualization if needed
5. Save output files (CSV, JSON, PNG) as requested:
   - For PNG files: Always use plt.savefig('filename.png', dpi=100, bbox_inches='tight')
   - Make sure to close figure after saving: plt.close()
   - Do NOT use plt.show()
6. Print clear status messages including which endpoint you're using
7. Handle errors gracefully
8. IMPORTANT: Always install packages you need at the beginning of the code
9. Only output executable Python code, no explanations or markdown

Pre-installed packages: requests, pandas, matplotlib, seaborn
Additional packages you can install: faker, openpyxl, plotly, numpy, scipy, etc.

Headers for requests:
{
    'xc-token': API_TOKEN,
    'Content-Type': 'application/json'
}

Generate clean, executable Python code that fulfills the user's request.`

    const { text: generatedCode } = await generateText({
        model: openai('gpt-4o'),
        system: systemPrompt,
        prompt: `User request: "${userRequest}"

Generate Python code to fulfill this request. The code should:
1. Fetch data from NocoDB API
2. Process/analyze the data as requested
3. Save results to files (CSV, JSON, or other formats)
4. Print clear status updates

Remember: Only output Python code, no explanations.`
    })

    // Clean the generated code (remove markdown if present)
    let cleanCode = generatedCode
        .replace(/```python\n?/g, '')
        .replace(/```\n?/g, '')
        .trim()

    console.log('\n📝 Generated Code:')
    console.log('─'.repeat(60))
    console.log(cleanCode)
    console.log('─'.repeat(60))
    console.log('\n▶️  Executing code in sandbox...\n')

    // Execute the generated code
    const { text, results, logs, error } = await sandbox.runCode(cleanCode)

    if (error) {
        console.error('❌ Error executing code:', error)
        await sandbox.kill()
        return
    }

    console.log('\n📄 Output:')
    console.log(text)

    if (logs && logs.stdout && logs.stdout.length > 0) {
        console.log('\n📋 Logs:')
        logs.stdout.forEach(log => console.log(log))
    }

    // Step 3: List and download all generated files from sandbox
    console.log('\n💾 Checking for generated files...')

    // Create output directory if not exists
    const outputDir = path.join(process.cwd(), 'output')
    if (!fs.existsSync(outputDir)) {
        fs.mkdirSync(outputDir, { recursive: true })
    }

    try {
        // List files in sandbox working directory
        const workingDir = '/home/user'
        const files = await sandbox.files.list(workingDir)

        // Filter out system files and only keep user-generated files
        const userFiles = files.filter(file =>
            file.type !== 'dir' &&
            !file.name.startsWith('.') &&
            !file.name.includes('ijava') &&
            !file.name.includes('install.py') &&
            !file.name.includes('requirements.txt')
        )

        if (userFiles && userFiles.length > 0) {
            console.log(`\n📁 Found ${userFiles.length} file(s):\n`)

            for (const file of userFiles) {
                try {
                    console.log(`   📄 ${file.name}`)

                    // Read file from sandbox with full path
                    const filePath = `${workingDir}/${file.name}`
                    const content = await sandbox.files.read(filePath)

                    // Check content type
                    if (Buffer.isBuffer(content)) {
                        console.log(`      📊 Content type: Buffer, Length: ${content.length} bytes`)
                    } else {
                        console.log(`      📊 Content type: ${typeof content}, Length: ${(content as string).length}`)
                    }


                    // Save to output directory
                    const outputPath = path.join(outputDir, file.name)

                    // Handle binary files (images, etc)
                    if (file.name.endsWith('.png') || file.name.endsWith('.jpg') || file.name.endsWith('.jpeg')) {
                        if (typeof content === 'string') {
                            console.log(`      📊 String length: ${content.length} chars`)

                            // 🔍 DEBUG: Check if UTF-8 replacement character (U+FFFD = 65533)
                            const firstCharCode = content.charCodeAt(0)
                            console.log(`      🔍 First char code: ${firstCharCode} (hex: ${firstCharCode.toString(16)})`)

                            // Check for UTF-8 replacement character (indicates encoding mismatch)
                            if (firstCharCode === 0xFFFD) {
                                console.log(`      ⚠️  DETECTED: UTF-8 replacement character (U+FFFD)`)
                                console.log(`      📌 This means binary data was decoded as UTF-8 instead of raw bytes`)
                                console.log(`      💡 Solution: Treating string as latin1 (raw bytes preserved)`)

                                // The string contains the correct data, just needs latin1 encoding
                                const fileData = Buffer.from(content, 'latin1')
                                console.log(`      ✅ Buffer size: ${fileData.length} bytes`)
                                fs.writeFileSync(outputPath, fileData)
                                console.log(`      ✅ Saved to: output/${file.name} (${fileData.length} bytes)`)
                            } else {
                                // Normal path - check if it's PNG or base64
                                const first10Hex = Array.from(content.substring(0, 10))
                                    .map(c => c.charCodeAt(0).toString(16).padStart(2, '0'))
                                    .join(' ')

                                console.log(`      🔍 First 10 bytes (hex): ${first10Hex}`)

                                // Check if it's base64
                                const isBase64 = /^[A-Za-z0-9+/]+=*$/.test(content.substring(0, 100))

                                let fileData: Buffer
                                if (isBase64) {
                                    console.log(`      🔧 Base64 detected - decoding...`)
                                    fileData = Buffer.from(content, 'base64')
                                } else {
                                    console.log(`      🔧 Raw binary detected - using latin1 encoding`)
                                    fileData = Buffer.from(content, 'latin1')
                                }

                                console.log(`      ✅ Buffer size: ${fileData.length} bytes`)
                                fs.writeFileSync(outputPath, fileData)
                                console.log(`      ✅ Saved to: output/${file.name} (${fileData.length} bytes)`)
                            }
                        } else if (Buffer.isBuffer(content)) {
                            fs.writeFileSync(outputPath, content)
                            console.log(`      ✅ Saved to: output/${file.name} (${(content as Buffer).length} bytes)`)
                        } else {
                            fs.writeFileSync(outputPath, content as any)
                            console.log(`      ✅ Saved to: output/${file.name}`)
                        }
                    } else {
                        // For text files
                        fs.writeFileSync(outputPath, content)
                        console.log(`      ✅ Saved to: output/${file.name}`)
                    }

                } catch (fileError: any) {
                    console.error(`      ⚠️  Could not download ${file.name}: ${fileError.message}`)
                }
            }

            console.log(`\n✨ All files saved to: ${outputDir}`)
        } else {
            console.log('⚠️  No output files found in sandbox')
        }

    } catch (listError: any) {
        console.error('⚠️ Could not list files:', listError.message)
    }

    // Close sandbox
    await sandbox.kill()
    console.log('\n✅ Sandbox closed')
    console.log('\n🎉 Done! Vào folder output/ để xem files đã tạo.')
}

// Run main function
main().catch(console.error)